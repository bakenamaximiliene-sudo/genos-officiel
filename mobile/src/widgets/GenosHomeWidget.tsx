import { Column, Image, Row, Text } from "@expo/ui/jetpack-compose";
import { createWidget } from "expo-widgets";

export type GenosWidgetCover = { title: string; uri: string };
export type GenosWidgetProps = {
  section: string;
  headline: string;
  subtitle: string;
  covers: GenosWidgetCover[];
};

const GenosHomeWidget = (props: GenosWidgetProps) => {
  "widget";
  return (
    <Column>
      <Row>
        <Text color="#B18BFF">GENOS</Text>
        <Text color="#AAA3B5">{props.section}</Text>
      </Row>
      <Text color="#FFFFFF">{props.headline}</Text>
      <Text color="#AAA3B5">{props.subtitle}</Text>
      <Row>
        {props.covers.map((cover) => (
          <Column>
            {cover.uri ? <Image source={{ uri: cover.uri }} contentDescription={cover.title} /> : null}
            <Text color="#FFFFFF">{cover.title}</Text>
          </Column>
        ))}
      </Row>
    </Column>
  );
};

export default createWidget<GenosWidgetProps>("GenosHomeWidget", GenosHomeWidget, {
  section: "À la une",
  headline: "Une sélection GENOS chaque semaine",
  subtitle: "Ouvre l'application pour actualiser les contenus",
  covers: [],
});
