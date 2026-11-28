import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import EntryPage from "@/app/ui/entry-page";

export default function LinkInvalidPage() {
  return (
    <EntryPage>
      <VStack gap={5}>
        <VStack gap={2}>
          <Heading level={1}>This link could not be completed</Heading>
          <Text color="secondary">
            Email links work once and expire after a while. They also need to be opened in the same browser
            where you started.
          </Text>
        </VStack>
        <List listStyle="disc" density="compact">
          <ListItem label={<Text>If you were confirming your email, it may already be confirmed. Try logging in.</Text>} />
          <ListItem label={<Text>If you were resetting your password, request a new link.</Text>} />
        </List>
        <VStack gap={2}>
          <Button href="/login" variant="primary" size="lg" width="100%" label="Go to log in" />
          <Button href="/auth/forgot-password" size="lg" width="100%" label="Request a new reset link" />
        </VStack>
      </VStack>
    </EntryPage>
  );
}
