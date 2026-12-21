import { Alert, Platform } from "react-native";
import GenosHomeWidget from "./GenosHomeWidget";

export function askToAddGenosWidget() {
  if (Platform.OS !== "android") return;
  Alert.alert(
    "Ajouter le widget GENOS",
    "GENOS peut afficher une rubrique à la fois sur votre écran d'accueil et la changer chaque semaine. Pour continuer, autorisez l'ajout du widget dans Android.",
    [
      { text: "Plus tard", style: "cancel" },
      {
        text: "Continuer",
        onPress: () => {
          Alert.alert(
            "Ajout du widget",
            "Maintenez votre doigt sur un espace vide de l'écran d'accueil, ouvrez Widgets, choisissez GENOS puis faites glisser le widget sur l'écran."
          );
        },
      },
    ]
  );
}

export function updateGenosWidget(input: {
  section: string;
  headline: string;
  subtitle: string;
  coverUri?: string;
  deepLink?: string;
}) {
  GenosHomeWidget.updateSnapshot({
    section: input.section,
    headline: input.headline,
    subtitle: input.subtitle,
    coverUri: input.coverUri ?? "",
    deepLink: input.deepLink ?? "genos://",
  });
}
