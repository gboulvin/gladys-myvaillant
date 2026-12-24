# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- A myVAILLANT server that never answers no longer blocks the integration for up to five minutes: every request now gives up after 15 seconds.

## [1.1.0] - 2026-11-30

### Added

- First version of the myVAILLANT integration, created from the Gladys JavaScript template.
- Cloud connection to the myVAILLANT service (login, token refresh, brand and country choice) and the "Test the connection" action.
- Devices: system (outdoor temperature, water pressure), heating zones (room temperature, heating activity, settable target) and hot water (temperature, settable target).
- Scene triggers "Heating started or stopped" and "Low water pressure"; scene actions "Set a target temperature" and "Refresh the data".
- Dashboard widget "Heating overview".
- Descriptions and texts in English, French, German and Spanish.

### Removed

- The demonstration devices, weather provider and example scenes of the template.

[Unreleased]: https://github.com/gboulvin/gladys-myvaillant/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-myvaillant/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-myvaillant/releases/tag/v1.1.0
