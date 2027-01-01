-- Accord Schema 0001: Identity, Sessions, Workspaces, Settings, and Sync Tokens
-- Target: PostgreSQL 16+ (uses column-targeted ON DELETE SET NULL and gen_random_uuid()).

create table users (
    id uuid primary key default gen_random_uuid(),
    email text not null unique,
    display_name text not null,
    password_hash text,
    google_subject text unique check (google_subject <> ''),
    created_at timestamptz not null default now()
);

create table sessions (
    token_hash bytea primary key,
    user_id uuid not null references users(id) on delete cascade,
    created_at timestamptz not null default now(),
    expires_at timestamptz not null
);

create index sessions_user_idx on sessions (user_id);
create index sessions_expires_idx on sessions (expires_at);

create table workspaces (
    id uuid primary key default gen_random_uuid(),
    slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
    name text not null check (length(name) between 1 and 80),
    kind text not null default 'team' check (kind in ('personal', 'team')),
    locked boolean not null default false,
    position int not null default 0,
    created_at timestamptz not null default now(),
    unique (id, kind)
);

create table workspace_members (
    workspace_id uuid not null references workspaces(id) on delete cascade,
    user_id uuid not null references users(id) on delete cascade,
    role text not null default 'member' check (role in ('owner', 'member')),
    workspace_kind text not null,
    primary key (workspace_id, user_id),
    foreign key (workspace_id, workspace_kind)
        references workspaces(id, kind) on update cascade on delete cascade,
    check (workspace_kind <> 'personal' or role = 'owner')
);

create index workspace_members_user_idx on workspace_members (user_id);
create unique index one_member_per_personal_workspace
    on workspace_members (workspace_id)
    where workspace_kind = 'personal';

-- Keep workspace_members.workspace_kind synchronized with workspaces.kind on insert/move.
create or replace function set_member_workspace_kind() returns trigger language plpgsql as $$
begin
    select w.kind into strict new.workspace_kind
      from workspaces w
     where w.id = new.workspace_id;
    return new;
end
$$;

create trigger fill_member_workspace_kind
    before insert or update of workspace_id on workspace_members
    for each row execute function set_member_workspace_kind();

create table workspace_invites (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    email text not null check (email ~ '^[^@\s]+@[^@\s]+$'),
    role text not null default 'member' check (role in ('owner', 'member')),
    invited_by uuid references users(id) on delete set null,
    created_at timestamptz not null default now(),
    accepted_at timestamptz,
    revoked_at timestamptz
);

create unique index workspace_invites_open
    on workspace_invites (workspace_id, lower(email))
    where accepted_at is null and revoked_at is null;

-- Automatically revoke open invites issued by an owner who is demoted or leaves the workspace.
create or replace function revoke_issued_workspace_invites() returns trigger language plpgsql as $$
begin
    update workspace_invites
       set revoked_at = now()
     where workspace_id = old.workspace_id
       and invited_by = old.user_id
       and revoked_at is null
       and accepted_at is null;
    return null;
end
$$;

create trigger revoke_invites_on_demotion
    after update of role on workspace_members
    for each row
    when (old.role = 'owner' and new.role <> 'owner')
    execute function revoke_issued_workspace_invites();

create trigger revoke_invites_on_departure
    after delete on workspace_members
    for each row execute function revoke_issued_workspace_invites();

create table user_settings (
    user_id uuid primary key references users(id) on delete cascade,
    theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
    sidebar_collapsed boolean not null default false,
    work_hours jsonb not null default '{"start":"09:00","end":"18:00","days":[1,2,3,4,5]}'::jsonb,
    triage_times jsonb not null default '["08:30","21:30"]'::jsonb,
    month_toggles jsonb not null default '{"tasks":true,"events":true,"records":true}'::jsonb,
    start_page text not null default 'day'
        check (start_page in ('day', 'week', 'month', 'compass', 'major', 'goals', 'mission', 'records', 'projects', 'wiki')),
    week_starts_on smallint not null default 0 check (week_starts_on in (0, 1)),
    wiki_url text not null default '' check (length(wiki_url) <= 240),
    updated_at timestamptz not null default now(),
    version int not null default 1
);

create table sync_tokens (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null,
    user_id uuid not null,
    label text not null check (length(btrim(label)) between 1 and 80),
    token_hash bytea not null unique check (octet_length(token_hash) = 32),
    scope text not null default 'write' check (scope in ('read', 'write')),
    created_at timestamptz not null default now(),
    expires_at timestamptz not null,
    last_used_at timestamptz,
    revoked_at timestamptz,
    foreign key (workspace_id, user_id)
        references workspace_members(workspace_id, user_id) on delete cascade,
    check (expires_at > created_at and expires_at <= created_at + interval '366 days')
);

create index sync_tokens_owner_idx on sync_tokens (workspace_id, user_id, created_at desc);
