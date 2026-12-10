# Architecture — Reflex Arena

## 1. System Architecture
```mermaid
flowchart LR
    U["Attendee Browser (Mobile/Desktop)"] -->|"HTTPS"| R["Render Web Service (Express + Vite Static)"]
    U -->|"Supabase JS SDK (Anon Key)"| SB["Supabase Platform"]
    subgraph SB["Supabase Platform"]
        PG["Postgres (rooms, scores)"]
        RT["Realtime (Presence + Postgres Changes)"]
    end
    R -->|"Healthcheck /api/health & Config"| U
```

## 2. Golden Demo Sequence
```mermaid
sequenceDiagram
    participant P1 as Player 1 (Stage)
    participant P2 as Player 2 (Audience)
    participant RT as Supabase Realtime
    participant PG as Supabase Postgres

    P1->>RT: Join Room Presence (handle, room_code)
    P2->>RT: Join Room Presence (handle, room_code)
    RT-->>P1: Sync online players count (2 online)
    P1->>P1: Complete 5 Reflex Rounds (avg ms, score)
    P1->>PG: INSERT into scores (room_code, handle, score, best_ms)
    PG-->>RT: Broadcast INSERT event
    RT-->>P1: Update Live Leaderboard
    RT-->>P2: Update Live Leaderboard
```

## 3. Core Data Model
```mermaid
erDiagram
    ROOMS ||--o{ SCORES : contains
    ROOMS {
        uuid id PK
        text code UK
        text title
        timestamptz created_at
    }
    SCORES {
        uuid id PK
        text room_code FK
        text handle
        int score
        int avg_reaction_ms
        int best_reaction_ms
        int accuracy_pct
        timestamptz created_at
    }
```

## 4. Real vs. Simulated/Fallback Matrix
| Component | Real Mode (Supabase Connected) | Fallback Mode (`SANDBOX` if keys missing/offline) |
| :--- | :--- | :--- |
| **Leaderboard Persistence** | Supabase Postgres `scores` table | In-memory Express `/api/scores` + seeded demo players |
| **Live Room Presence** | Supabase Realtime `presence` channel | Simulated local room ticker + active player state |
| **Score Broadcast** | Supabase Realtime `postgres_changes` | Polling / optimistic local state update |
| **Reflex Engine** | 100% real client-side `performance.now()` timing | 100% real client-side `performance.now()` timing |
