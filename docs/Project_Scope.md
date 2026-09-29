# Care Companion — Project Scope & Product Brief

## 1. Project Overview

Care Companion is a personalized AI companion system designed for elderly users and configured by a caregiver.

The caregiver prepares and maintains personal context about an elderly end user. The AI uses this context to provide a more relevant, personalized, and accessible conversational experience.

The system is designed to support multiple caregivers and end users.

For the master's thesis evaluation, five caregiver/end-user pairs will participate as the initial testing group. Five is an evaluation sample, NOT a system limit.

---

## 2. Core Concept

The fundamental relationship is:

Caregiver → End User → Individual Companion

Each end user has their own personalized AI companion.

One caregiver can create and manage a maximum of two end-user profiles.

Example:

Caregiver / Child
│
├── End User 1
│   └── Individual Companion
│
└── End User 2
    └── Individual Companion

The two end users are independent.

Each companion has its own:
- Profile
- Health information
- Personal context
- Memories
- Preferences
- Conversation history

The system does not require the caregiver to specify whether an end user is a parent, grandparent, uncle, aunt, or another relationship.

A relationship field may be added later if it provides a clear product benefit, but it does not determine the system structure.

---

## 3. Users

### Caregiver

The caregiver is the person who sets up and maintains Care Companion for one or more elderly end users.

For the thesis evaluation, the caregivers will primarily be children setting up the system for their parents.

The caregiver can:
- Create their account
- Create one or two end-user profiles
- Enter and edit end-user information
- Personalize each companion
- Add health information
- Maintain information over time
- Access each end user's companion

### Elderly End User

The end user interacts directly with their individual Care Companion.

They should be able to:
- Have conversations
- Ask questions
- Share images
- Receive personalized responses
- Access current information when appropriate

The elderly interface should remain significantly simpler than the caregiver interface.

---

## 4. End User Profiles

A caregiver can create:

- One end-user profile, or
- Two end-user profiles

Maximum: 2 end-user profiles per caregiver.

The caregiver should be able to create an end-user profile without selecting a predefined family relationship.

Basic information identifies the person and provides the foundation for their companion.

The system should not assume that the end user is necessarily the caregiver's parent or another specific type of relative.

---

## 5. Caregiver Dashboard

The caregiver dashboard has five main areas:

### 1. Home / Overview

Provides:
- Overview of the caregiver's end users
- Companion status
- Recent activity
- Quick actions

### 2. People

Used to:
- Create end-user profiles
- View end users
- Edit profiles
- Access each person's companion

The dashboard should clearly distinguish between End User 1 and End User 2 when both profiles exist.

### 3. Personalization

Used to configure the AI's understanding of each end user.

Potential information includes:
- About them
- Family/context
- Preferences
- Memories
- Daily life
- Things they often need help with
- Communication preferences

### 4. Health

Used to maintain relevant health information.

Potential information includes:
- Conditions
- Medications
- Allergies
- Doctor information
- Emergency contact
- Other relevant health information

This is contextual information for the companion, not a full medical-record system.

### 5. Settings

Potential areas:
- Caregiver account
- Companion settings
- Privacy
- Data management

Settings do not need to be fully implemented initially.

---

## 6. Caregiver Onboarding

The initial onboarding flow is:

1. Create Caregiver Account
2. Create End User Profile
3. Complete Basic Profile
4. Personalization (Optional)
5. Health Information (Optional)
6. Companion Ready
7. Dashboard

The caregiver may then optionally create a second end-user profile.

### Required information

Basic profile information is required.

### Optional information

The caregiver can skip:
- Personalization
- Memories
- Preferences
- Daily life
- Things they need help with
- Health information

A companion should be usable after the basic profile is created.

The system should allow the caregiver to enrich the companion later.

The onboarding experience should feel like:

"Help me introduce this person to their new companion."

It should NOT feel like completing a complex database form.

---

## 7. Elderly Companion Interface

The elderly interface should prioritize simplicity, accessibility, and confidence.

Core interaction:

"How can I help you?"

Primary actions may include:
- Talk to me
- Show me
- Type a question

The interface should expose significantly less complexity than the caregiver dashboard.

Each end user opens their own individual companion.

---

## 8. Existing Technical Foundation

The current prototype already includes:

- Next.js
- React
- Supabase
- OpenAI Responses API
- GPT-4.1
- Image understanding
- Web search
- Long-term memory
- AI Constitution
- Shared Context Builder
- Conversation history
- Git/GitHub

The existing working chat pipeline should be preserved.

Do not redesign the architecture unless there is a strong technical reason.

---

## 9. Current Prototype vs Target System

The current prototype contains hard-coded concepts such as:

- `main-user`
- `wife`

These are acceptable for the current prototype.

The target system should eventually support:

Caregiver
  ↓
End User 1 / End User 2
  ↓
Individual Companion

Each end user's personal information and companion context must remain separated from the other end user's information.

The transition from the prototype to the target model should be done deliberately and incrementally.

Do not break the existing working chat functionality while implementing this transition.

---

## 10. Thesis Evaluation

The system will be tested with five caregiver/end-user pairs.

For the intended evaluation scenario:

Child / Caregiver
        ↓
Configures elderly end user
        ↓
Individual Care Companion
        ↓
Parent / Elderly User
        ↓
Real-world use and evaluation

A caregiver may have one or two end users.

The five caregiver/end-user pairs represent the initial evaluation sample.

The system itself is not limited to five caregivers.

---

## 11. Design Principles

### Product

- Simple for the elderly
- Powerful but understandable for caregivers
- Personalized rather than generic
- Personal context should improve the companion's usefulness
- Start simple and become more personalized over time
- Each end user has an independent companion

### UX

- Elderly interface = interaction
- Caregiver interface = configuration
- Avoid unnecessary complexity
- Do not require caregivers to fill out every possible field
- Information should be editable after onboarding
- The caregiver should always understand which end user's information they are editing

### Engineering

- Preserve working functionality
- Prefer maintainable, scalable solutions
- Avoid unnecessary architecture changes
- Avoid unnecessary files and abstractions
- Build incrementally
- Test before refactoring
- Do not make product decisions without explicit direction

---

## 12. Out of Scope

The project is NOT intended to become a general healthcare platform.

Do not introduce unrelated functionality simply because it could theoretically be useful.

Any new major feature should be evaluated against the core purpose:

Caregiver prepares
        ↓
AI personalizes
        ↓
Elderly end user interacts
        ↓
Companion becomes useful in everyday life

---

## 13. Working Rule for AI Coding Agents

AI coding agents such as Codex should:

1. Inspect the existing implementation before making changes.
2. Follow this project brief.
3. Preserve existing functionality.
4. Avoid independent product or architectural decisions.
5. Explain substantial proposed changes before implementing them.
6. Make changes incrementally.
7. Test changes where possible.
8. Do not redesign working systems without a strong technical reason.

Product scope and architectural direction are decided by the project owner.