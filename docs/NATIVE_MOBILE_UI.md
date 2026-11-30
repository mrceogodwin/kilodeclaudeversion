# Kilode native mobile UI

The mobile home surface uses the supplied **Kilode — Talk News. Real People.** HTML as its visual reference, while the real React application remains responsible for data and actions.

## Implementation mapping

- Dark charcoal/black surfaces with warm yellow actions and muted green accents.
- Compact top bar with menu, search, notifications, messages, and account access.
- Live ticker and horizontal shortcuts for Cinema, Jobs, Market, Music, Rooms, Ads, Rent, and Events.
- Five-item bottom dock: Feed, Chat, Create, Music, and Me.
- Existing server-backed feed, story upload, likes, replies, reposts, moderation and account handlers are retained.

## Source boundary

`public/kilode-app/index.html` is a static prototype. Its in-memory/sample interactions are not used as the production data layer. The live application uses the existing React components and server functions with the KilodeClaudeversion Neon setup.

The legacy Kilode project and database are not part of this implementation.