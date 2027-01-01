# AURIX for iPhone

This is the first iOS app shell for AURIX. It is a SwiftUI application with an embedded
WebKit view that opens the current AURIX client at https://fo4ex.github.io/Aurix/.

## Build

The GitHub Actions workflow builds an unsigned iOS Simulator app on a macOS runner.
It does not produce an installable iPhone IPA: installing on a physical iPhone requires
Apple code signing and provisioning. TestFlight distribution requires Apple Developer
Program membership.

## Current limitations

- The app shell is native SwiftUI, while the existing AURIX music interface is loaded
  from the hosted AURIX client. This first step does not yet bundle the music frontend.
- Yandex sign-in, audio playback, background playback, and media controls must be
  tested on a physical iPhone before claiming iOS support.
- No Android source, existing music libraries, or Supabase configuration is modified.
