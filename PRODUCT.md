# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Two equal audiences on the e-learning portal:
- **Older adults (learners)** in Myanmar and abroad, learning everyday digital skills on phones and tablets, often with a family member nearby. They open public lessons and lessons a caregiver shared.
- **Caregivers** (adult family members, admin-approved accounts) who browse the lesson catalogue, create lessons with AI or from scratch, adapt existing lessons for one person, and share them with the people they look after.

## Product Purpose
Care Companion helps older adults learn everyday digital skills, with support from their caregivers. The portal is where lessons are found, taken, made and shared. Success: a learner finishes a lesson on their own; a caregiver turns "Mum can't book a Grab" into a working lesson in minutes.

## Positioning
- **Everyday digital skills:** practical tasks (Google Maps, Translate, booking a Grab ride, video calls), not academic courses.
- **Made by people who care:** caregivers write or adapt lessons for a specific person (device, pace, starting point); AI is a helper whose output the caregiver reviews.
- **Step-by-step Yes/No checkpoints:** every lesson is a short run of checkpoints ("Do you see the blue button?"); Yes leads on, No gives help. Not videos, not long text.
- **Burmese + English:** every lesson is in one of the two languages; Burmese must render well.

## Operating Context
Next.js web app (master's-thesis study). Caregivers use laptops and phones; learners mostly phones and tablets. Lessons are private until a caregiver publishes privately and shares with a household member; public lessons are listed in the catalogue.

## Capabilities and Constraints
Core functions that must keep working on the portal:
- Catalogue: search by title or topic, language filter (All / English / Burmese), paging, open a lesson.
- Lesson page: take the lesson (checkpoint player), copy lesson link, share with household (caregivers), adapt this lesson (caregivers).
- My courses: list of own lessons with state (Draft, Needs attention, Published privately, Archived), paging, create a lesson.
- Create: with AI (topic, language, what to teach, optional instructions, optional personalisation for one household member with explicit consent, follow-up question) or from scratch.
- Editor: lesson details, checkpoints (question, If Yes, If No, image upload with description and source, safety advice, existing illustration, reorder, add, remove), AI step suggestions, save, preview, publish privately, delete.
- Caregiver navigation: Explore, My courses, My people, account menu (settings, administration for admins, log out).
Authorization, data flow and API routes stay as they are; only presentation changes.

## Brand Commitments
- Name: **Care Companion**.
- Logo: the open, irregular hand-drawn oval (`app/companion-logo.tsx`), drawn in the surrounding text colour.
- Deep teal `#0F5E59` stays the core accent (owner, 2026-12-01).
- Standing style preference: cleaner, smooth, casual, modern (owner steer, 2026-12-01).

## Evidence on Hand
- Real lesson topics: Using Google Translate, Using Google Maps, Booking a Grab ride (currently placeholders on the home page).
- No real testimonials, learner numbers, or photographs of users exist; do not invent them.
- The public catalogue is currently empty on the live database; designs must look complete with zero, one and many lessons.

## Product Principles
1. One clear next step per screen; never make an older adult guess.
2. Show the lesson itself (its checkpoints), not claims about it.
3. Care is personal: language for a specific person, not a crowd.
4. AI assists, the caregiver decides; say plainly what AI sees.
5. Both languages are first-class.

## Accessibility & Inclusion
Older adults are primary users: body text at least 16px (18px on learner screens), controls at least 44px (48px on learner screens), WCAG AA contrast, plain language, nothing that relies on hover or colour alone. Burmese needs a Myanmar-capable font with generous line height.
