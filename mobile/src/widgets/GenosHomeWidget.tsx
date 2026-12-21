import { Column, Image, Row, Text } from "@expo/ui/jetpack-compose";
import { createWidget } from "expo-widgets";

export type GenosWidgetProps = {
  section: string;
  headline: string;
  subtitle: string;
  coverUri: string;
  deepLink: string;
};

const GenosHomeWidget = (props: GenosWidgetProps) => {
  "widget";
  return (
    <Column>
      <Row>
        <Text color="#B18BFF">GENOS</Text>
        <Text color="#AAA3B5">{props.section}</Text>
      </Row>
      <Row>
        {props.coverUri ? (
          <Image source={{ uri: props.coverUri }} contentDescription={props.headline} />
        ) : null}
        <Column>
          <Text color="#FFFFFF">{props.headline}</Text>
          <Text color="#AAA3B5">{props.subtitle}</Text>
          <Text color="#B18BFF">Ouvrir dans GENOS</Text>
        </Column>
      </Row>
    </Column>
  );
};

export default createWidget<GenosWidgetProps>("GenosHomeWidget", GenosHomeWidget, {
  section: "À la une",
  headline: "Ouvre GENOS pour découvrir la sélection",
  subtitle: "Une nouvelle rubrique chaque semaine",
  coverUri: "",
  deepLink: "genos://",
});
