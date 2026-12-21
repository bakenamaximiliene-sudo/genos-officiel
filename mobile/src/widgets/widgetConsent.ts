import { Alert, Platform } from "react-native";

export function askToAddGenosWidget() {
  if (Platform.OS !== "android") return;
  Alert.alert(
    "Ajouter le widget GENOS",
    "GENOS peut afficher une seule rubrique à la fois et la renouveler tous les 7 jours. Voulez-vous continuer ?",
    [
      { text: "Refuser", style: "cancel" },
      {
        text: "J'accepte",
        onPress: () => Alert.alert(
          "Ajouter GENOS à l'écran d'accueil",
          "Maintenez votre doigt sur un espace vide de l'écran d'accueil, ouvrez Widgets, choisissez GENOS puis faites glisser le widget sur votre écran."
        ),
      },
    ]
  );
}
