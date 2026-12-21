import { Alert, Platform } from "react-native";
import GenosWidgetPin from "../../modules/genos-widget-pin";

export function askToAddGenosWidget() {
  if (Platform.OS !== "android") return;
  Alert.alert(
    "Ajouter le widget GENOS",
    "Avec ton accord, Android va ouvrir la demande officielle d'ajout du widget GENOS sur ton écran d'accueil. Tu pourras encore annuler dans Android.",
    [
      { text: "Refuser", style: "cancel" },
      {
        text: "J'accepte",
        onPress: () => {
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
    ]
  );
}
