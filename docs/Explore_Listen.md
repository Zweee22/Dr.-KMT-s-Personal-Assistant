# Explore final simplification and Listen

Implemented locally on `pilot/caregiver-usability`, 4 November 2026. No commit, push, merge, deployment, dependencies, audio storage, service integration or database changes. Existing unrelated work is preserved.

## Interface

The learner guide no longer renders Help with this guide or About this guide. The floating Ask a Question remains the existing personalized chatbot. Opening it preserves drafts/history and the mounted guide; Back to Guide returns to the same step. There is no separate chatbot or automatic message submission.

Source retrieval, verification checks, source IDs/metadata, response validation and visual matching are unchanged internally. Essential step safety notes remain visible. A short plain-language warning appears for steps with no supporting source IDs; no claim is made that linked or AI-generated instructions have been independently verified. Compatibility notices without separated safety metadata remain visible rather than risk hiding old safety content. New-task access remains available outside the removed About section, without requiring guide completion.

## Listen/Stop

`app/assistant/step-listen.tsx` uses browser-native `speechSynthesis` and `SpeechSynthesisUtterance`; no application audio endpoint or recording/storage is involved. A labelled speaker-icon button reads the current heading, instruction and any safety note, at a modestly slower rate. Text and 56px minimum touch targets remain. Listen requires an explicit tap/click; there is no autoplay.

Voices are matched by language, with local voices preferred. English requires an English voice. Burmese requires a Burmese voice (my/bur); an English voice is never substituted. Burmese script in the step also prevents selection of an English voice even when the profile language differs. Missing voices or unsupported APIs produce localized feedback and preserve written instructions. Voice-list changes update availability, without starting speech. A browser/OS-provided voice can itself require network access; this implementation adds no external speech-service integration and does not promise offline playback.

Stop cancels queued/active owned playback. Step changes, completion, starting another task, leaving Explore, opening the chatbot, component unmount and backgrounding cancel playback. Stale end/error callbacks are ignored. A failure-to-start watchdog restores Listen and shows unavailable feedback; it is not a user timer. Natural completion also restores Listen. React remounting isolates playback/state between steps.

The implementation follows the [SpeechSynthesis API](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis) and [utterance API](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisUtterance). Device voice installation, language availability, pronunciation and audio output remain controlled by the browser/OS.

## Validation

185/185 automated tests passed. TypeScript, lint, diff checks, production build and Sharp runtime/route-trace verification passed.

Mocked browser-API/component tests cover English utterance content and selected voice, Burmese selection and missing-voice fallback, refusal to use English for Burmese script, delayed voice-list updates, no autoplay, Listen/Stop, natural completion, stale callbacks, errors/start timeout, step/language changes, inactive/unmounted guide, backgrounding, unsupported browsers, localized feedback, speaker semantics, removal of Help/About, safety visibility, existing navigation/chat return, and full functional regressions.

**No audio behavior was verified on a real device.** The browser connector again failed navigation, preventing real-browser playback and layout review. Automated tests verify requested API calls and state transitions, not audible output, pronunciation, installed iPhone voices or real mobile cancellation timing. English and Burmese audible quality, Safari playback/voice availability, VoiceOver, large-text layout and device volume/silent-mode behavior remain untested. No paid model calls or learner database records were needed for this pass.

## Local real-device checklist

1. Open a fresh guide in a paired learner session. Confirm Help/About are absent and text, safety, visuals and Previous/Next remain.
2. Tap Listen on an English step. Confirm the heading/instruction/safety are spoken, the button changes to Stop, and natural completion restores Listen. Stop midway.
3. Start again, then move to another step, finish the guide, go Home, start another task, open Ask a Question, and background the app. Confirm audio stops in each case; return from chat to the same guide/step.
4. Repeat with a Burmese profile, both with and without an installed Burmese voice. With no matching voice, confirm the localized message and no English substitute.
5. Review unsupported-browser behavior, keyboard activation, screen-reader labels, large text and small-phone scrolling. No real-device results are implied until this checklist is performed.
