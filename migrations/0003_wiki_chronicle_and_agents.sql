-- Accord Schema 0003: Three-Layer Wiki, Revisions, Approval Queue (Dream Proposals), and Agent Sessions
-- Target: PostgreSQL 16+ (uses column-targeted ON DELETE SET NULL and GIN array indexes).

create table wiki_notes (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    project_id uuid,
    para_level text not null default 'inbox'
        check (para_level in ('inbox', 'project', 'area', 'resource', 'archive')),
    layer text not null default 'l2'
        check (layer in ('l1', 'l2', 'l3')),
    entity_kind text not null default 'concept'
        check (entity_kind in (
            'core_context', 'memory_briefing', 'schema', 'project', 'person',
            'guide', 'persona', 'concept', 'daily', 'bootstrap', 'raw'
        )),
    immutable boolean not null default false,
    path text not null check (length(path) between 1 and 300),
    title text not null check (length(title) between 1 and 200),
    content text not null default '',
    frontmatter jsonb not null default '{}'::jsonb,
    tags text[] not null default '{}',
    links text[] not null default '{}',
    edited_by_kind text not null default 'human' check (edited_by_kind in ('human', 'agent')),
    edited_by_name text not null default '' check (length(edited_by_name) <= 120),
    version int not null default 1 check (version >= 1),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    archived_at timestamptz,
    unique (workspace_id, id),
    unique (workspace_id, path),
    foreign key (workspace_id, project_id) references projects(workspace_id, id) on delete set null (project_id)
);

create index wiki_notes_ws_para_idx
    on wiki_notes (workspace_id, para_level, updated_at desc)
    where archived_at is null;
create index wiki_notes_ws_project_idx
    on wiki_notes (workspace_id, project_id, updated_at desc)
    where archived_at is null;
create index wiki_notes_ws_layer_idx
    on wiki_notes (workspace_id, layer, entity_kind, updated_at desc)
    where archived_at is null;
create index wiki_notes_links_gin_idx on wiki_notes using gin (links);
create index wiki_notes_tags_gin_idx on wiki_notes using gin (tags);

create table wiki_revisions (
    id uuid primary key default gen_random_uuid(),
    note_id uuid not null,
    workspace_id uuid not null references workspaces(id) on delete cascade,
    version int not null,
    title text not null,
    content text not null,
    edited_by_kind text not null default 'human' check (edited_by_kind in ('human', 'agent')),
    edited_by_name text not null default '',
    summary text not null default '',
    created_at timestamptz not null default now(),
    foreign key (workspace_id, note_id) references wiki_notes(workspace_id, id) on delete cascade
);

create index wiki_revisions_note_idx on wiki_revisions (note_id, version desc);

create table dream_proposals (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    source_note_id uuid,
    source_kind text not null default 'agent'
        check (source_kind in ('agent', 'bootstrap', 'n8n-daily', 'manual')),
    title text not null check (length(title) between 1 and 200),
    summary text not null default '',
    status text not null default 'pending'
        check (status in ('pending', 'applied', 'rejected', 'reverted')),
    ops_json jsonb not null default '[]'::jsonb check (jsonb_typeof(ops_json) = 'array'),
    snapshot_json jsonb not null default '{}'::jsonb,
    created_by_name text not null default 'AI Agent' check (length(created_by_name) <= 120),
    created_at timestamptz not null default now(),
    applied_at timestamptz,
    reverted_at timestamptz,
    foreign key (workspace_id, source_note_id)
        references wiki_notes(workspace_id, id) on delete set null (source_note_id)
);

create index dream_proposals_ws_status_idx on dream_proposals (workspace_id, status, created_at desc);
create index dream_proposals_source_note_idx
    on dream_proposals (workspace_id, source_note_id)
    where source_note_id is not null;

create table agent_sessions (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    provider text not null
        check (provider in ('claude_code', 'codex', 'cursor', 'git', 'cli', 'custom')),
    session_key text not null check (length(session_key) between 1 and 200),
    folder text not null default '' check (length(folder) <= 500),
    project_id uuid,
    project_by text not null default 'none'
        check (project_by in ('none', 'rule', 'name', 'manual')),
    started_at timestamptz not null,
    ended_at timestamptz not null,
    turns int not null default 0,
    active_seconds int not null default 0,
    model text,
    branch text,
    files jsonb not null default '[]'::jsonb,
    commits jsonb not null default '[]'::jsonb,
    prompts jsonb not null default '[]'::jsonb,
    outcome text,
    updated_at timestamptz not null default now(),
    unique (workspace_id, provider, session_key),
    foreign key (workspace_id, project_id) references projects(workspace_id, id) on delete set null (project_id),
    check (started_at <= ended_at)
);

create index agent_sessions_ws_time_idx on agent_sessions (workspace_id, started_at desc);
create index agent_sessions_project_idx on agent_sessions (workspace_id, project_id, started_at desc);
