import { spawn } from "node:child_process";
import {
  GIT_HTTP_RESPONSE_LIMIT,
  GIT_HTTP_REQUEST_LIMIT,
  type GitHttpRequest,
  type GitHttpResponse,
} from "@newfront/git";

/** Only CGI translation lives here. Git parses packets, packs and ref commands.
 * A process group lets timeout/limit enforcement terminate Git's helpers too.
 */
export async function gitHttpBackend(
  root: string,
  repositoryPath: string,
  hooks: string,
  request: GitHttpRequest,
  environment: NodeJS.ProcessEnv,
): Promise<GitHttpResponse> {
  const upload = request.operation.endsWith("upload");
  const advertise = request.operation.startsWith("advertise-");
  const service = upload ? "git-upload-pack" : "git-receive-pack";
  const bytes = await new Promise<Buffer>((resolve, reject) => {
    const child = spawn(
      "git",
      [
        "-c",
        `core.hooksPath=${hooks}`,
        "-c",
        "http.receivepack=true",
        "-c",
        "http.getanyfile=false",
        "-c",
        "receive.fsckObjects=true",
        "-c",
        `receive.maxInputSize=${GIT_HTTP_REQUEST_LIMIT}`,
        "-c",
        `http.maxRequestBuffer=${GIT_HTTP_REQUEST_LIMIT}`,
        "-c",
        "gc.auto=0",
        "http-backend",
      ],
      {
        detached: true,
        env: {
          ...environment,
          GIT_PROJECT_ROOT: root,
          GIT_HTTP_EXPORT_ALL: "1",
          PATH_INFO: `/${repositoryPath}/${advertise ? "info/refs" : service}`,
          QUERY_STRING: advertise ? `service=${service}` : "",
          REQUEST_METHOD: advertise ? "GET" : "POST",
          CONTENT_TYPE: advertise ? "" : `application/x-${service}-request`,
          CONTENT_LENGTH: String(request.body.byteLength),
          HTTP_CONTENT_ENCODING:
            request.encoding === "gzip" ? "gzip" : undefined,
          GIT_PROTOCOL: request.protocol ?? "version=0",
          REMOTE_USER: "ayumi-gateway",
          REMOTE_ADDR: "127.0.0.1",
          AYUMI_GIT_WRITE_SCOPE: request.access,
        },
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
    let failure: Error | undefined;
    const stop = (error: Error) => {
      failure ??= error;
      if (child.pid) {
        try {
          process.kill(-child.pid, "SIGKILL");
        } catch (error) {
          if (!(
            error instanceof Error &&
            "code" in error &&
            error.code === "ESRCH"
          ))
            failure = new Error("Could not terminate Git HTTP process", {
              cause: error,
            });
        }
      }
    };
    const timer = setTimeout(
      () => stop(new Error("Git HTTP operation timed out")),
      30_000,
    );
    const chunks: Buffer[] = [];
    let size = 0;
    child.stdout.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > GIT_HTTP_RESPONSE_LIMIT)
        stop(new Error("Git HTTP output exceeds limit"));
      else chunks.push(chunk);
    });
    // Never put client-controlled Git diagnostics or packet bytes in host logs.
    child.stderr.resume();
    child.stdin.on("error", (error: NodeJS.ErrnoException) => {
      if (error.code !== "EPIPE") stop(error);
    });
    child.once("error", (error) => {
      failure = error;
    });
    child.once("close", (code) => {
      clearTimeout(timer);
      if (failure || code !== 0)
        reject(failure ?? new Error("Git HTTP backend failed"));
      else resolve(Buffer.concat(chunks, size));
    });
    child.stdin.end(request.body);
  });
  const separator = bytes.indexOf("\r\n\r\n");
  if (separator < 0 || separator > 8192)
    throw new Error("Invalid Git CGI headers");
  const headers = new Headers();
  for (const line of bytes
    .subarray(0, separator)
    .toString("ascii")
    .split("\r\n")) {
    const colon = line.indexOf(":");
    if (colon < 1) throw new Error("Invalid Git CGI header");
    headers.append(line.slice(0, colon), line.slice(colon + 1).trim());
  }
  const status = Number((headers.get("Status") ?? "200").split(" ")[0]);
  const contentType = headers.get("Content-Type");
  if (!Number.isInteger(status) || status < 200 || status > 599 || !contentType)
    throw new Error("Invalid Git CGI response");
  return { status, contentType, body: bytes.subarray(separator + 4) };
}
