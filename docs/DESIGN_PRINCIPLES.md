# Underscore design principles

Underscore makes a sound someone chooses and lets them get on with their day. Use these principles to decide what belongs in the player. The [style guide](STYLE_GUIDE.md) covers presentation on Android and the static web.

## Give attention back

A person opening the player should be able to identify the sound, start it or stop it in seconds. A listener returning after an interruption needs to know what happened and whether playback will resume. Give those answers priority over configuration, explanations and branding.

Protect empty space on the player. Keep navigation at the bottom and give each secondary task its own screen. Do not fill spare room with summaries, extra branding or suggestions.

Prefer one useful default to another decision. Keep familiar shortcuts within reach. Put occasional tasks such as exporting a library behind a clearly named action. Keep the primary controls still. A spectrum is useful to someone inspecting a mix and distracting to someone trying to sleep. Leave it closed until requested.

## Respect the listening environment

Start silent by default. Keep intentional launch playback a reversible choice in dedicated mode. Imports always require a separate decision to play. Preserve one playback owner per platform and keep device volume under the listener’s control. Prefer stationary sound, gentle transitions and ordinary output routes. Surface speaker fallback and automatic starts before the listener enables them.

Changing the sound leaves the timer alone. A pause, an explicit stop and an interrupted output have different consequences. Preserve the distinction across the app, shortcuts and media controls. A quick action should finish where it began. Only active playback warrants a notification. Avoid prompts, scores, streaks, advertising and incentives to return.

## Make depth optional

A useful first listen requires no knowledge of filters or audio focus. Give an experienced listener access to precise settings without making everyone read them. Keep an effective summary near each choice. Compare sound, playback and privacy independently. Ignore inactive parameters, resolve ties in displayed order and explain comparisons on request. A count of changed settings cannot predict perceived similarity.

Make the difference between replacement and addition explicit. A playback preset replaces playback preferences. Privacy has its own independent preset. Choosing a starting sound replaces the mix, adding a layer combines sounds and setting a duration replaces the timer. Only the extension action adds minutes.

Use neutral language. Describe the sound and its state. Leave judgments of comfort, concentration, sleep and benefit to the listener. Never imply that a volume percentage measures exposure or that masking works equally well everywhere.

## Keep control local

Make sound on the device. Keep the Android release free of Internet permission and both players free of accounts, purchases, analytics, hosted libraries and network SDKs. Minimize what is stored. Distinguish the browser host, offline cache, local library and deliberate exports. Keep the limits of platform backup, device transfer and lock-screen visibility clear.

Put consequences involving consent, privacy or loss before the decision, even when they take space. A person can skip reading how a preset comparison works. They need to know whether a file includes names before they send it.

## Preserve the listener’s work

Keep names, pins, playback choices and privacy separate from the recipe. Respect spelling and preserve muted layers, disabled bands and older sounds through edits and round trips. Keep the original until an explicit update. Offer recovery where possible. Preview imports, validate a complete restore before writing and explain what survived a failure.

Prefer small, inspectable changes with dependable recovery. Keep the brand replaceable and portable formats independent of it. Check changes against [commitments](COMMITMENTS.md), [privacy](PRIVACY.md), [sound codes](SOUND-CODES.md) and [synthesis](DSP.md). Keep both platforms and their shared tests in agreement.

## Decision checklist

1. What can the listener accomplish sooner, or skip reading altogether?
2. Can an existing control or default do the job with less configuration?
3. Can someone stop sound immediately and tell what will happen after an interruption?
4. Which consequence must be visible now? Which detail can wait?
5. Does the change expose, retain or alter a name, a sound or a copy?
6. Can someone undo the change and still play an old recipe?
7. Does the task work with large text, keyboard navigation and a screen reader?
8. Can a reviewer verify the claim offline? What still needs a physical device?
