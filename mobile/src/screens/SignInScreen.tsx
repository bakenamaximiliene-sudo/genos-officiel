import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useAuth } from "../providers/AuthProvider";

export function SignInScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!email.trim() || !password) {
      setError("Saisis ton adresse e-mail et ton mot de passe.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Connexion impossible. Réessaie.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>TON UNIVERS CRÉATIF</Text>
      <Text style={styles.title}>Bienvenue sur GENOS</Text>
      <Text style={styles.subtitle}>Connecte-toi avec le compte que tu utilises déjà sur GENOS.</Text>
      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder="Adresse e-mail"
        placeholderTextColor="#777181"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="emailAddress"
        style={styles.input}
      />
      <TextInput
        value={password}
        onChangeText={setPassword}
        placeholder="Mot de passe"
        placeholderTextColor="#777181"
        secureTextEntry
        textContentType="password"
        style={styles.input}
        onSubmitEditing={() => void submit()}
      />
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Pressable disabled={busy} onPress={() => void submit()} style={({ pressed }) => [styles.button, pressed && styles.pressed, busy && styles.disabled]}>
        {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Se connecter</Text>}
      </Pressable>
      <Text style={styles.note}>Tu n'as pas encore de compte ? Crée-le sur genos-officiel.lovable.app, puis reviens te connecter ici.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", paddingHorizontal: 24, gap: 14 },
  eyebrow: { color: "#B18BFF", fontSize: 11, fontWeight: "800", letterSpacing: 2 },
  title: { color: "#FFFFFF", fontSize: 29, fontWeight: "800" },
  subtitle: { color: "#B5AFBF", fontSize: 14, lineHeight: 21, marginBottom: 12 },
  input: { backgroundColor: "#171321", borderWidth: 1, borderColor: "#383047", borderRadius: 13, paddingHorizontal: 15, paddingVertical: 15, color: "#FFFFFF", fontSize: 15 },
  button: { backgroundColor: "#7441D8", borderRadius: 13, paddingVertical: 16, alignItems: "center", marginTop: 5 },
  buttonText: { color: "#FFFFFF", fontWeight: "800", fontSize: 15 },
  pressed: { opacity: 0.82 },
  disabled: { opacity: 0.6 },
  error: { color: "#FF8C9A", fontSize: 13 },
  note: { color: "#918B9C", fontSize: 12, lineHeight: 18, marginTop: 8 },
});
