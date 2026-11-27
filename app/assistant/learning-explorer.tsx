"use client";
import { useRef, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { catalogCards, learningTopics, type CatalogCard } from "@/lib/learning-catalog";
import { getLearnerCopy } from "@/lib/learner-copy";
import CardImageViewer from "./card-image-viewer";
import CompanionBack from "./companion-back";
import { learningActivities } from "@/lib/learning-activities";

export default function LearningExplorer({ language, onPrepareQuestion, onExit, active = true }: { onExit?: () => void; language?: string | null; onPrepareQuestion: (card: CatalogCard) => void; /** False while another screen is showing (this one stays mounted); then it sets no back arrow. */ active?: boolean }) {
  const { labels } = getLearnerCopy(language);
  const [suit, setSuit] = useState("");
  const [rank, setRank] = useState("");
  const [topicSuit, setTopicSuit] = useState("");
  const [selected, setSelected] = useState<CatalogCard | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const focusHeading = () => requestAnimationFrame(() => title.current?.focus());
  const topic = learningTopics.find(item => item.suit === topicSuit);
  const openCard = (card: CatalogCard) => { setSelected(card); focusHeading(); };
  const selectedPreview = selected ? { id: selected.id, name: `${selected.identity} · ${selected.name}`, url: selected.url, width: selected.width, height: selected.height } : null;
  if (selected && selectedPreview) return <VStack gap={5} as="section" data-card-detail aria-labelledby="card-detail-title">
    {active && <CompanionBack title={selected.title} label={labels.backCards} onClick={() => { setSelected(null); focusHeading(); }} />}
    <VStack gap={1}>
      <Text weight="semibold" color="accent">{selected.identity} · {selected.name}</Text>
      <Heading level={2} id="card-detail-title" ref={title} tabIndex={-1} className="sr-only">{selected.title}</Heading>
    </VStack>
    <Button variant="primary" size="lg" width="100%" label={labels.about} onClick={() => onPrepareQuestion(selected)} />
    <Text type="supporting" color="secondary">{labels.cardHelp}</Text>
    <CardImageViewer card={selectedPreview} language={language} />
    <Card padding={5}><VStack gap={2}><Heading level={3}>{labels.printed}</Heading><p lang="en">{selected.printed_content}</p></VStack></Card>
    <Text type="supporting" color="secondary">{labels.printedLanguage}</Text>
  </VStack>;

  return <VStack gap={5} as="section" data-learning-activity={learningActivities[0].id} aria-labelledby="explore-title">
    {active && !topic && onExit && <CompanionBack title={labels.topics} label={labels.exploreGames} onClick={onExit} />}
    {active && topic && <CompanionBack title={`${topic.symbol} ${topic.topic}`} label={labels.backTopics} onClick={() => { setTopicSuit(""); focusHeading(); }} />}
    <Heading level={2} id="explore-title" ref={title} tabIndex={-1} className="sr-only">{topic ? `${topic.symbol} ${topic.topic}` : labels.topics}</Heading>
    {!topic ? <>
      <Text color="secondary">{labels.firstActivity}</Text><Text>{labels.browseHelp}</Text>
      <Collapsible trigger={<Text weight="semibold">{labels.physical}</Text>} defaultIsOpen={false}>
        <form noValidate onSubmit={event => { event.preventDefault(); const card = catalogCards.find(card => card.suit === suit && card.rank === rank); if (card) openCard(card); }}>
          <VStack gap={4}>
            <Text>{labels.physicalHelp}</Text>
            <FormLayout>
              <Selector label={labels.suit} placeholder={labels.chooseSuit} value={suit || undefined} options={learningTopics.map(item => ({ value: item.suit, label: `${item.symbol} ${item.name}` }))} onChange={value => setSuit(value ?? "")} />
              <Selector label={labels.rank} placeholder={labels.chooseRank} value={rank || undefined} options={["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"].map(item => ({ value: item, label: item }))} onChange={value => setRank(value ?? "")} />
            </FormLayout>
            <Button type="submit" variant="primary" size="lg" width="100%" isDisabled={!suit || !rank} label={labels.find} />
          </VStack>
        </form>
      </Collapsible>
      <Grid columns={{ minWidth: 300, max: 2 }} gap={4} data-topic-list>{learningTopics.map(item => <ClickableCard key={item.suit} label={item.topic} padding={5} height="100%" onClick={() => { setTopicSuit(item.suit); focusHeading(); }}>
        <HStack gap={4} vAlign="center" hAlign="between" height="100%">
          <HStack gap={4} vAlign="center"><Heading level={2} aria-hidden="true">{item.symbol}</Heading><VStack gap={1}><Text type="large" weight="bold">{item.topic}</Text><Text color="secondary">{item.name} · 13 cards</Text><Text type="supporting" color="secondary">{item.description}</Text></VStack></HStack>
          <Icon icon="chevronRight" color="secondary" />
        </HStack>
      </ClickableCard>)}</Grid>
    </> : <><Text>{labels.browseHelp}</Text><Grid columns={{ minWidth: 150 }} gap={3} data-card-list>{catalogCards.filter(card => card.suit === topic.suit).map(card => <ClickableCard key={card.id} label={`${card.identity} · ${card.name}: ${card.title}`} padding={2} onClick={() => openCard(card)}>
      <VStack gap={2}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={card.url} alt="" width={card.width} height={card.height} loading="lazy" className="block h-auto w-full" />
        <Text type="supporting" color="secondary">{card.identity} · {card.name}</Text>
        <Text weight="bold">{card.title}</Text>
      </VStack>
    </ClickableCard>)}</Grid></>}
  </VStack>;
}
