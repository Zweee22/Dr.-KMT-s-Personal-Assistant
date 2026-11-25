import { Collapsible } from "@astryxdesign/core/Collapsible";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

export default function InstallInstructions() {
  return <Collapsible trigger={<Text weight="semibold">Add Care Companion to your iPhone</Text>} defaultIsOpen={false}>
    <VStack gap={3}>
      <List listStyle="decimal">
        <ListItem label={<Text>Open your family member’s pairing link in Safari.</Text>} />
        <ListItem label={<Text>Tap Share, then Add to Home Screen. If shown, turn on Open as Web App, then tap Add.</Text>} />
        <ListItem label={<Text>Open Care Companion from its Home Screen icon before entering your PIN.</Text>} />
        <ListItem label={<Text>If asked, paste your family member’s pairing link here, then enter your PIN.</Text>} />
      </List>
      <Text>If a link opens in Safari, open Care Companion from its Home Screen icon and paste the link here. Ask your family member for help if needed.</Text>
    </VStack>
  </Collapsible>;
}
