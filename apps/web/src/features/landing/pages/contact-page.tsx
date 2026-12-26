import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";
import { Segmented } from "@newfront/ui/components/segmented";
import { Textarea } from "@newfront/ui/components/textarea";
import { LandingFrame } from "../landing-frame";
import { Heading, Letter, Smile, Word } from "../letter";
import { contactChannels, emailDraft } from "../public-data";
import { usePageMeta } from "../public-meta";

const topics = [
  { value: "support", label: "Support" },
  { value: "privacy", label: "Privacy" },
  { value: "billing", label: "Extras" },
  { value: "feedback", label: "Feedback" },
] as const;

export function ContactPage({ signedIn }: { signedIn: boolean }) {
  usePageMeta(
    "Contact",
    "Contact Planar for support, privacy requests, security reports or feedback.",
  );
  const [topic, setTopic] =
    useState<(typeof topics)[number]["value"]>("support");
  const [error, setError] = useState("");
  const channel = topic === "billing" ? "support" : topic;
  const recipient = contactChannels.find((item) => item.id === channel)!;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const name = String(values.get("name")).trim();
    const email = String(values.get("email")).trim();
    const message = String(values.get("message")).trim();
    if (!name || message.length < 10) {
      setError(
        !name
          ? "Enter your name."
          : "Write at least 10 characters in your message.",
      );
      form
        .querySelector<HTMLElement>(
          !name ? "#contact-name" : "#contact-message",
        )!
        .focus();
      return;
    }
    setError("");
    const subject = topics.find((item) => item.value === topic)!.label;
    window.location.href = emailDraft(
      recipient.email,
      subject,
      `${message}\n\n${name}\n${email}`,
    );
  }

  return (
    <LandingFrame signedIn={signedIn}>
      <section className="public-section">
        <header className="public-heading">
          <Heading as="h1" label="Get in touch">
            Get in{" "}
            <Word>
              t
              <Letter form="o" color="pink">
                <Smile />
              </Letter>
              uch
            </Word>
          </Heading>
        </header>
        <div className="contact-grid">
          <form
            className="public-form"
            onSubmit={onSubmit}
            onChange={() => setError("")}
          >
            <div className="ui-field">
              <span className="ui-field-label">Topic</span>
              <Segmented
                aria-label="Message topic"
                options={topics}
                value={topic}
                onValueChange={setTopic}
              />
            </div>
            <div className="public-form-row">
              <div className="ui-field">
                <label htmlFor="contact-name" className="ui-field-label">
                  Name
                </label>
                <Input
                  id="contact-name"
                  name="name"
                  autoComplete="name"
                  required
                />
              </div>
              <div className="ui-field">
                <label htmlFor="contact-email" className="ui-field-label">
                  Email
                </label>
                <Input
                  id="contact-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                />
              </div>
            </div>
            <div className="ui-field">
              <label htmlFor="contact-message" className="ui-field-label">
                Message
              </label>
              <Textarea
                id="contact-message"
                name="message"
                rows={6}
                placeholder="How can we help?"
                required
              />
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="landing-actions">
              <Button type="submit" size="lg">
                Open email draft
              </Button>
              <p>Send to {recipient.email} from your email app.</p>
            </div>
          </form>
          <div className="contact-channels">
            {contactChannels.map(
              ({ icon: Icon, title, email, note, color }) => (
                <div key={title} data-color={color}>
                  <h2>
                    <Icon size={20} />
                    {title}
                  </h2>
                  <a href={`mailto:${email}`}>{email}</a>
                  <p>{note}</p>
                </div>
              ),
            )}
            <div className="landing-actions">
              <Link to="/faq" className="section-link">
                FAQ
              </Link>
              <Link to="/privacy" className="section-link">
                Privacy
              </Link>
            </div>
          </div>
        </div>
      </section>
    </LandingFrame>
  );
}
