import { credentials, type Credentials } from "@newfront/domain";
import { useRef, useState, type ComponentProps } from "react";
import {
  Image,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  View,
  type TextInputInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Field, Problem } from "../components/controls";
import { Heading, Text } from "../components/text";
import { authClient } from "../lib/server";

type Mode = keyof typeof credentials;
type FieldName = keyof Credentials;

/** Shown until there is a session, which signing in or up starts. */
export function SignIn() {
  const [mode, setMode] = useState<Mode>("signin");
  return <Form key={mode} mode={mode} onMode={setMode} />;
}

function Form({ mode, onMode }: { mode: Mode; onMode: (mode: Mode) => void }) {
  const { top, bottom } = useSafeAreaInsets();
  const signup = mode === "signup";
  const [values, setValues] = useState<Credentials>({
    name: "",
    email: "",
    password: "",
  });
  /** Fields are checked as they are typed in once they were submitted. */
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const email = useRef<TextInputInstance>(null);
  const password = useRef<TextInputInstance>(null);
  const entered = credentials[mode].safeParse({
    ...values,
    email: values.email.trim(),
  });
  const problem = (name: FieldName) =>
    submitted
      ? entered.error?.issues.find(({ path }) => path[0] === name)?.message
      : undefined;
  const field = (name: FieldName) => ({
    value: values[name],
    problem: problem(name),
    editable: !pending,
    onChangeText: (text: string) => setValues({ ...values, [name]: text }),
  });
  async function submit() {
    if (pending) return;
    setSubmitted(true);
    setError(null);
    if (!entered.success) return;
    const { name, ...known } = entered.data;
    setPending(true);
    try {
      const result = signup
        ? await authClient.signUp.email({ name, ...known })
        : await authClient.signIn.email(known);
      if (result.error)
        setError(result.error.message ?? "Couldn’t sign in. Please try again.");
    } catch {
      setError("Couldn’t reach Planar. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.form,
          { paddingTop: top + 24, paddingBottom: bottom + 24 },
        ]}
      >
        <Image source={require("../../assets/icon.png")} style={styles.mark} />
        <Heading size="headline" style={styles.title}>
          {signup ? "Create your account" : "Sign in to Planar"}
        </Heading>
        {signup && (
          <Labelled
            {...field("name")}
            label="Name"
            autoComplete="name"
            autoFocus
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => email.current?.focus()}
          />
        )}
        <Labelled
          {...field("email")}
          ref={email}
          label="Email"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          keyboardType="email-address"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => password.current?.focus()}
        />
        <Labelled
          {...field("password")}
          ref={password}
          label="Password"
          autoCapitalize="none"
          autoComplete={signup ? "new-password" : "current-password"}
          secureTextEntry
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
        />
        {error && <Problem>{error}</Problem>}
        <View style={styles.actions}>
          <Button
            label={
              pending ? "Please wait…" : signup ? "Create account" : "Sign in"
            }
            disabled={pending}
            onPress={() => void submit()}
          />
          <Button
            variant="plain"
            label={
              signup ? "Already have an account? Sign in" : "Create an account"
            }
            disabled={pending}
            onPress={() => onMode(signup ? "signin" : "signup")}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Labelled({
  label,
  problem,
  ...props
}: ComponentProps<typeof Field> & { label: string; problem?: string }) {
  return (
    <View style={styles.field}>
      <Text weight="medium">{label}</Text>
      <Field
        {...props}
        accessibilityLabel={label}
        accessibilityHint={problem}
      />
      {problem && <Problem>{problem}</Problem>}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  form: {
    flexGrow: 1,
    justifyContent: "center",
    gap: 16,
    paddingHorizontal: 24,
  },
  mark: {
    width: 48,
    height: 48,
    borderRadius: 15,
  },
  title: { marginBottom: 8 },
  field: { gap: 6 },
  actions: { gap: 8, marginTop: 8 },
});
