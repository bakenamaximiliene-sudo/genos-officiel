import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, SafeAreaView, StatusBar, StyleSheet, Text, View } from "react-native";
import { AuthProvider, useAuth } from "./src/providers/AuthProvider";
import { hasMobileBackendConfig } from "./src/lib/supabase";
import { ContentListScreen } from "./src/screens/ContentListScreen";
import { SignInScreen } from "./src/screens/SignInScreen";
import { TabBar, type TabKey } from "./src/components/TabBar";
import { askToAddGenosWidget, promptGenosWidgetOnFirstLaunch } from "./src/widgets/widgetConsent";
import { refreshGenosWidget, registerGenosWidgetBackgroundRefresh } from "./src/widgets/widgetData";

function FeatureScreen({ title, description }: { title: string; description: string }) {
  return (
    <View style={styles.feature}>
      <Text style={styles.featureMark}>GENOS</Text>
      <Text style={styles.featureTitle}>{title}</Text>
      <Text style={styles.featureDescription}>{description}</Text>
      <Text style={styles.featureNote}>Cette section sera migrée progressivement vers l'interface native, sans WebView.</Text>
    </View>
  );
}

function ProfileScreen() {
  const { session, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!session) return <SignInScreen />;

  return (
    <View style={styles.profile}>
      <View style={styles.avatar}><Text style={styles.avatarText}>{(session.user.email?.[0] ?? "G").toUpperCase()}</Text></View>
      <Text style={styles.profileTitle}>Ton compte GENOS</Text>
      <Text style={styles.profileEmail}>{session.user.email}</Text>
      <Pressable onPress={() => askToAddGenosWidget()} style={styles.widgetButton}>
        <Text style={styles.widgetButtonText}>Ajouter le widget GENOS</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable
        disabled={busy}
        onPress={async () => {
          setBusy(true);
          setError(null);
          try { await signOut(); }
          catch (cause) { setError(cause instanceof Error ? cause.message : "Déconnexion impossible."); }
          finally { setBusy(false); }
        }}
        style={styles.signOut}
      >
        {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.signOutText}>Se déconnecter</Text>}
      </Pressable>
    </View>
  );
}

function AppShell() {
  const { loading } = useAuth();
  useEffect(() => {
    void refreshGenosWidget();
    void registerGenosWidgetBackgroundRefresh();
    void promptGenosWidgetOnFirstLaunch();
  }, []);
  const [activeTab, setActiveTab] = useState<TabKey>("home");

  if (!hasMobileBackendConfig) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="light-content" />
        <View style={styles.config}>
          <Text style={styles.brand}>GENOS</Text>
          <Text style={styles.configTitle}>Configuration nécessaire</Text>
          <Text style={styles.configText}>Ajoute EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY dans l'environnement de l'application mobile. N'ajoute jamais de clé secrète ou service_role dans l'application.</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loading) {
    return <SafeAreaView style={styles.safe}><StatusBar barStyle="light-content" /><View style={styles.loading}><ActivityIndicator color="#A77AFF" size="large" /></View></SafeAreaView>;
  }

  let screen: ReactNode;
  switch (activeTab) {
    case "home": screen = <ContentListScreen mode="home" />; break;
    case "studio": screen = <FeatureScreen title="AI Studio" description="Imagine et crée tes propres univers avec les outils IA de GENOS." />; break;
    case "moviebox": screen = <ContentListScreen mode="moviebox" />; break;
    case "shorts": screen = <ContentListScreen mode="shorts" />; break;
    case "profile": screen = <ProfileScreen />; break;
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <View style={styles.header}>
        <Text style={styles.brand}>GENOS</Text>
        <Text style={styles.tagline}>tout commence ici</Text>
      </View>
      <View style={styles.content}>{screen}</View>
      <TabBar activeTab={activeTab} onChange={setActiveTab} />
    </SafeAreaView>
  );
}

export default function App() {
  return <AuthProvider><AppShell /></AuthProvider>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#09070F" },
  header: { height: 62, paddingHorizontal: 19, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#30263F" },
  brand: { color: "#FFFFFF", fontSize: 21, fontWeight: "900", letterSpacing: 1.5 },
  tagline: { color: "#A78ADB", fontSize: 11, fontWeight: "600" },
  content: { flex: 1 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  config: { flex: 1, justifyContent: "center", padding: 26, gap: 14 },
  configTitle: { color: "#FFFFFF", fontSize: 22, fontWeight: "800" },
  configText: { color: "#AAA3B5", fontSize: 14, lineHeight: 22 },
  feature: { flex: 1, alignItems: "center", justifyContent: "center", padding: 28 },
  featureMark: { color: "#B18BFF", fontSize: 12, fontWeight: "900", letterSpacing: 3 },
  featureTitle: { color: "#FFFFFF", fontSize: 25, fontWeight: "900", marginTop: 12 },
  featureDescription: { color: "#B0A9BA", fontSize: 14, lineHeight: 22, textAlign: "center", marginTop: 10 },
  featureNote: { color: "#817A8C", fontSize: 12, lineHeight: 18, textAlign: "center", marginTop: 20 },
  profile: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 12 },
  avatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: "#39235F", alignItems: "center", justifyContent: "center", marginBottom: 8 },
  avatarText: { color: "#FFFFFF", fontSize: 30, fontWeight: "900" },
  profileTitle: { color: "#FFFFFF", fontSize: 21, fontWeight: "800" },
  profileEmail: { color: "#A8A1B2", fontSize: 13 },
  widgetButton: { backgroundColor: "#241A36", borderWidth: 1, borderColor: "#6E4DA8", paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12, marginTop: 12 },
  widgetButtonText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  signOut: { backgroundColor: "#35243E", paddingHorizontal: 24, paddingVertical: 13, borderRadius: 12, marginTop: 14 },
  signOutText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  error: { color: "#FF8C9A", fontSize: 12 },
});
