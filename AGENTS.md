# Repository Guidelines

## Product Scope

This repository is for a personal video-journaling application targeting mobile and desktop. Keep the experience private, approachable, and organized around conversations across time. The product currently has three planned areas:

- **Mirror World (镜世)** helps users find past video moments and have real-time conversations with a past version of themselves.
- **Past World (旧世)** stores recordings, events, personal reflections, and questions for a future self. Questions may include a deliberate wait for a future response.
- **Reflection World (映世)** captures present-day expectations and anticipated replies for a future self.

Treat these as product concepts. Confirm detailed interaction and storage behavior in the relevant feature work before encoding assumptions in shared interfaces.

## Project Structure

The browser prototype uses static HTML, CSS, and JavaScript. Keep browser UI and media coordination in `src/app.js`, reusable record rules in `src/entries.js`, and IndexedDB access in `src/journal-store.js`. Keep tests in `tests/` and shared media assets in a clear resource location. Record architecture changes in the README.

## Build, Test, and Development

The prototype needs no build step or package installation. Follow the README for the local HTTP server and Node.js test commands. Verify shared behavior and each supported platform using the project’s documented checks.

## Coding & Testing Conventions

Use the formatter, linter, and naming patterns adopted by the chosen languages and frameworks. Keep feature boundaries explicit, avoid duplicating shared behavior across platforms, and add regression tests for changes to video retrieval, recording metadata, timed questions, and cross-device behavior. Do not claim platform support until its build and relevant tests pass.

## Commits & Pull Requests

Use concise imperative commit subjects, such as `feat: add past-video search` or `fix: preserve delayed questions`. Pull requests should explain the user-facing change, list validation commands and results, link related issues, and include screenshots or recordings for interface changes.

## Privacy & Configuration

Video, voice, reflections, and future-directed messages are sensitive personal data. Keep credentials and local configuration out of Git, use example configuration with placeholder values, and document data handling decisions alongside the feature that introduces them.
