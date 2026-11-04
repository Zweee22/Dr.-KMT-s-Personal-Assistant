# Care Companion — Product Vision & Scope Reference

**Version:** 1.0  
**Decision date:** 3 November 2026  
**Status:** Agreed product direction; implementation of revised learning format pending

## 1. Registered thesis title

**Care Companion: Designing a Hybrid Physical-Digital Support System for Older Adults and Their Caregivers**

The title is registered and will not be changed. The product direction below fits within it.

## 2. One-sentence product definition

Care Companion helps older adults find, understand, and use practical information for everyday life through accessible AI-guided instructions, personalized reference information, simple practice activities, and familiar physical playing cards, with support from caregivers.

## 3. Core objective

**The objective is useful knowledge and practical ability—not completing cards, collecting points, or progressing through courses.**

Care Companion should help older adults answer questions such as *How do I do this?*, understand the answer, and take the next practical step. The content should be concrete, actionable, and appropriate to the learner's context.

The four initial priorities are a deliberate personal choice informed by the needs of the designer's parents. They define the MVP focus, not a permanent limit on future topics.

## 4. Four priority topics

| Topic | Nature of support | Example |
|---|---|---|
| **Directions** | General practical knowledge and how-to guidance | Using Google Maps; preparing to use Grab or food delivery |
| **Scam Awareness** | General safety knowledge and practical decision-making | Recognizing suspicious messages, links, and requests |
| **Health** | Semi-personalized reference information | Caregiver-configured medicines, allergies, emergency contacts |
| **Home System** | Semi-personalized household reference information | Wi-Fi, household instructions, useful contacts and utilities |

These topics do **not** need identical interfaces or learning mechanics.

## 5. Locked physical-card direction

- The existing **52-card deck**, organized into four suits representing the four priority topics, is accepted as the physical component of the project.
- The cards provide generalized content and a familiar, tangible entry point into the digital experience.
- The current designs are **locked for the MVP**, except for typos, factual corrections, and necessary production fixes.
- A **Burmese-language edition** remains planned.
- Cards are **not** the learning objective, a required entry point, or proof of understanding.
- Future decks or designs are possible but **out of scope for the current MVP**.

## 6. Agreed digital product structure

### Explore — primary practical-learning experience

Explore answers the user's own *how-to* questions with clear, AI-generated, step-by-step instructions. It is not restricted to the 52 cards or a fixed course sequence.

**Expected experience:**
1. The learner types or asks what they want to do (for example, “How do I use Google Maps?” or “How do I book a Grab taxi?”).
2. The system produces a concise, readable, numbered practical guide.
3. Where useful and available, it includes **relevant, authentic, verified screenshots or images** of the real app/interface.
4. It provides **independent, relevant, checked links** to official help pages or external tutorials (including YouTube where appropriate).
5. The learner can ask the existing AI companion about confusing steps.
6. The guidance is available in the learner's preferred language, including English/Burmese support.

**Reliability rule:** The system must not fabricate app screenshots, present AI illustrations as real screenshots, invent links, or call an external tutorial “verified” without checking it. If suitable visuals or links cannot be found or verified, show an honest text-only guide and explain the limitation. Instructions may depend on app version, device, and country; ask or qualify when necessary.

### Games — practical reinforcement

Games provide short, feasible, understandable activities, **initially focused on Scam Awareness**. Examples include recognizing suspicious messages and choosing safe responses. Give clear feedback and explanations; avoid punitive scoring or unnecessary complexity.

The existing Ace-to-King arrangement activity may remain as an optional or legacy card game, but **it is not an assessment of topic knowledge** and must not control access to learning.

### My Health — retain existing functionality

Keep the existing caregiver-configured health reference information. This is an information-access feature, **not a medical diagnosis, monitoring, or treatment system**. Avoid expanding its scope for the MVP.

### My Home — retain existing functionality

Keep the existing caregiver-configured household reference information. Do not expand into complex home automation or unsupported sensitive-password storage.

### Ask a Question — retain existing AI companion

Keep the existing personalized chatbot, including card-aware conversations and relevant conversation capabilities. It remains accessible across the learner experience. Explore is a structured **how-to presentation** of practical guidance; Chat is the flexible conversational interface. They should complement rather than duplicate one another.

### Caregiver dashboard — retain

Preserve the current caregiver dashboard and its personalization/reference-information functions. Caregivers support the older adult's experience; a full caregiver-management redesign is not part of this direction.

## 7. Navigation and interaction principles

- Keep the current caregiver dashboard and learner display as the foundation; **adjust the learning presentation**, not the whole application.
- The principal learner destinations are **Explore, Games, My Health, and My Home**, with **Ask a Question** readily available.
- Explore should be the clearest primary path for learning how to do something.
- Users must be able to ask about a topic directly **without finding a physical card first**.
- Use short language, large targets, simple navigation, and English/Burmese localization.
- Prefer actionable instructions over abstract explanations or lengthy lectures.

## 8. What is explicitly *not* the product goal

- Teaching playing-card order as a proxy for knowledge.
- Making learners finish 13 cards to “pass” a topic.
- Requiring course levels, unlocks, or linear progression before they can ask questions.
- Building full tutorials or courses for every possible topic in advance.
- Turning the product into a comprehensive medical platform, home-management system, or full learning-management system.
- Replacing the existing caregiver dashboard, Health, Home, or chatbot merely to accommodate the new Explore design.

## 9. Existing implementation versus future work

**Already built (local development):** 52-card integration, card-aware AI, interactive card browsing/game mechanics, learner interface, caregiver dashboard, chatbot, and Health/Home reference pages. The latest Milestone 3 work was **committed locally** on `pilot/caregiver-usability`, but **not pushed, merged, or deployed** as of this document.

**Next to design and implement:** The new Explore how-to format and its source/image verification workflow; a small set of practical scam-awareness games; corresponding learner-navigation adjustments. Existing card interactions may be reused selectively, not treated as the central learning model.

**Still to validate:** Real-device usability, Burmese wording, accessibility, reliability of generated instructions, quality of external sources, and older-adult comprehension/usefulness.

## 10. MVP priorities and sequencing

1. **Design Explore first** using a concrete real-world example such as Google Maps or Grab. Specify input, guide structure, authentic images, sources, and follow-up questions.
2. Define an implementable **source and image verification approach**; do not promise arbitrary accurate screenshots for every query.
3. Build a **small, well-designed set of Scam Awareness scenarios/quizzes**.
4. Preserve and minimally adjust existing Health, Home, caregiver dashboard, and chatbot.
5. Conduct focused usability and practical-task testing once the core experience is sufficiently coherent.
6. Prepare the Burmese card edition and review language quality.

## 11. Thesis evaluation framing

Evaluate whether the system helps older adults **access, understand, and act on useful information**. Possible observations include ability to find a relevant guide, follow steps, identify the next action, understand safety advice, ask clarifying questions, and report confidence. Do not interpret card-order completion as evidence of knowledge or real-world mastery.

## 12. Decision filter for future ideas

Before adding a feature, ask:

1. Does it directly help older adults **find, understand, or use** practical information in the four priority areas?
2. Is it simpler and clearer than the existing alternative?
3. Does it preserve the usefulness of the existing caregiver and learner systems?
4. Can we deliver and evaluate it credibly within the thesis MVP?
5. Does it require reliable evidence or visuals that we cannot actually verify?

If the answer is unclear, **defer the feature** rather than changing the product direction.

## 13. Stable decisions versus open design questions

**Locked decisions:** registered thesis title; four priorities; existing 52-card designs (except corrections and Burmese edition); caregiver dashboard and learner display retained; Explore as practical how-to guidance; Games as practical reinforcement, initially scams; Health/Home and chatbot retained; card-order game not treated as knowledge assessment; no required level progression.

**Open questions for design:** exact Explore screen layout; how to obtain, check, and maintain authentic screenshots; criteria for calling tutorials verified; how much source verification can be automated; exact scam-game formats; final placement of the legacy card game; specific user-testing protocol.

---

**Guiding principle:** *The cards represent the topics. The interface presents the information. The AI helps explain it. The outcome is knowing what to do in everyday life.*

**Change control:** Treat this document as the baseline. Future changes should be intentional, written down, and justified by user needs or testing evidence—not by feature enthusiasm or temporary confusion.
