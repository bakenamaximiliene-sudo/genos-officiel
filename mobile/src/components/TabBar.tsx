import { Pressable, StyleSheet, Text, View } from "react-native";

export type TabKey = "home" | "studio" | "moviebox" | "shorts" | "profile";

const tabs: { key: TabKey; label: string }[] = [
  { key: "home", label: "Accueil" },
  { key: "studio", label: "Studio IA" },
  { key: "moviebox", label: "Movie Box" },
  { key: "shorts", label: "Shorts" },
  { key: "profile", label: "Profil" },
];

export function TabBar({
  activeTab,
  onChange,
}: {
  activeTab: TabKey;
  onChange: (tab: TabKey) => void;
}) {
  return (
    <View style={styles.bar}>
      {tabs.map((tab) => {
        const active = activeTab === tab.key;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(tab.key)}
            style={styles.item}
          >
            <View style={[styles.indicator, active && styles.indicatorActive]} />
            <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 66,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    backgroundColor: "#100D18",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#30263F",
    paddingBottom: 6,
  },
  item: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 8 },
  indicator: { width: 22, height: 3, borderRadius: 3, marginBottom: 7 },
  indicatorActive: { backgroundColor: "#9B6BFF" },
  label: { color: "#8E8998", fontSize: 10, fontWeight: "600" },
  labelActive: { color: "#FFFFFF" },
});
