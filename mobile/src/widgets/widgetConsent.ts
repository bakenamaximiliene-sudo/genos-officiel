import { Alert, Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import GenosWidgetPin from "../../modules/genos-widget-pin";

const CONSENT_KEY = "genos_widget_consent_v1";

export async function promptGenosWidgetOnFirstLaunch(): Promise<void> {
  if (Platform.OS !== "android") return;
  const choice = await SecureStore.getItemAsync(CONSENT_KEY);
  if (choice !== null) return;
  askToAddGenosWidget(true);
}

export function askToAddGenosWidget(firstLaunch = false) {
  if (Platform.OS !== "android") return;
  Alert.alert(
    "Ajouter le widget GENOS",
    "Avec ton accord, Android va ouvrir la demande officielle d'ajout du widget GENOS sur ton écran d'accueil. Tu pourras encore annuler dans Android.",
    [
      {
        text: "Refuser",
        style: "cancel",
        onPress: () => {
          if (firstLaunch) void SecureStore.setItemAsync(CONSENT_KEY, "declined");
        },
      },
      {
        text: "J'accepte",
        onPress: async () => {
          if (firstLaunch) await SecureStore.setItemAsync(CONSENT_KEY, "accepted");
          try {
            const requested = GenosWidgetPin.requestPin();
            if (!requested) {
              Alert.alert(
                "Ajout manuel du widget",
                "Ton lanceur Android ne prend pas en charge l'ajout direct. Maintiens un espace vide de l'écran d'accueil, ouvre Widgets, choisis GENOS puis fais glisser le widget."
              );
            }
          } catch {
            Alert.alert(
              "Ajout manuel du widget",
              "Maintiens un espace vide de l'écran d'accueil, ouvre Widgets, choisis GENOS puis fais glisser le widget."
            );
          }
        },
      },
    ],
    { cancelable: true, onDismiss: () => {
      if (firstLaunch) void SecureStore.setItemAsync(CONSENT_KEY, "declined");
    } }
  );
}
