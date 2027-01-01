-- Accord Schema 0002: Direction, Planner, Projects, Tasks, Collaboration, Schedule, and Activity
-- Target: PostgreSQL 16+ (uses column-targeted ON DELETE SET NULL for tenant-scoped composite FKs).

-- ---------------------------------------------------------------------------
-- 1. Direction: Roles, Core Values, Principles/Mission History, Notes, Goals
-- ---------------------------------------------------------------------------

create table life_roles (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    name text not null check (length(name) between 1 and 40),
    color text not null check (color ~ '^#[0-9a-f]{6}$'),
    statement text not null default '' check (length(statement) <= 2000),
    wiki_page text check (wiki_page is null or length(wiki_page) between 1 and 300),
    position int not null default 0,
    archived boolean not null default false,
    version int not null default 1,
    unique (workspace_id, id)
);

create table core_values (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    name text not null check (length(name) between 1 and 60),
    description text not null default '' check (length(description) <= 2000),
    position int not null default 0,
    created_at timestamptz not null default now(),
    version int not null default 1,
    unique (workspace_id, id),
    unique (workspace_id, name)
);

create table role_values (
    workspace_id uuid not null references workspaces(id) on delete cascade,
    role_id uuid not null,
    value_id uuid not null,
    primary key (role_id, value_id),
    foreign key (workspace_id, role_id) references life_roles(workspace_id, id) on delete cascade,
    foreign key (workspace_id, value_id) references core_values(workspace_id, id) on delete cascade
);

create index role_values_value_idx on role_values (value_id);

create table mission_versions (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    kind text not null check (kind in ('personal', 'family', 'company')),
    body text not null check (length(body) between 1 and 8000),
    created_at timestamptz not null default now(),
    unique (workspace_id, id)
);

create index mission_versions_idx on mission_versions (workspace_id, kind, created_at);

create table direction_notes (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    written_on date not null,
    title text not null default '' check (length(title) <= 200),
    body text not null check (length(body) between 1 and 4000),
    status text not null default 'exploring' check (status in ('exploring', 'confirmed', 'hold')),
    created_at timestamptz not null default now(),
    version int not null default 1,
    unique (workspace_id, id)
);

create index direction_notes_idx on direction_notes (workspace_id, written_on);

create table goals (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    title text not null check (length(title) between 1 and 200),
    statement text not null default '' check (length(statement) <= 4000),
    status text not null default 'active' check (status in ('active', 'achieved', 'hold', 'dropped')),
    due_on date,
    measure text not null default '' check (length(measure) <= 200),
    unit text not null default '' check (length(unit) <= 40),
    target_value numeric,
    current_value numeric,
    position int not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    version int not null default 1,
    unique (workspace_id, id)
);

create index goals_ws_idx on goals (workspace_id, position);

create table goal_roles (
    workspace_id uuid not null references workspaces(id) on delete cascade,
    goal_id uuid not null,
    role_id uuid not null,
    primary key (goal_id, role_id),
    foreign key (workspace_id, goal_id) references goals(workspace_id, id) on delete cascade,
    foreign key (workspace_id, role_id) references life_roles(workspace_id, id) on delete cascade
);

create index goal_roles_role_idx on goal_roles (role_id);

create table goal_values (
    workspace_id uuid not null references workspaces(id) on delete cascade,
    goal_id uuid not null,
    value_id uuid not null,
    primary key (goal_id, value_id),
    foreign key (workspace_id, goal_id) references goals(workspace_id, id) on delete cascade,
    foreign key (workspace_id, value_id) references core_values(workspace_id, id) on delete cascade
);

create index goal_values_value_idx on goal_values (value_id);

-- ---------------------------------------------------------------------------
-- 2. Projects, Members, Stages, and Access Helpers
-- ---------------------------------------------------------------------------

create table projects (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    parent_id uuid,
    key text not null check (key ~ '^[A-Z][A-Z0-9]{1,9}$'),
    name text not null check (length(name) between 1 and 120),
    kind text not null default 'project' check (kind in ('group', 'project')),
    status text not null default 'active' check (status in ('idea', 'todo', 'active', 'done')),
    summary text not null default '' check (length(summary) <= 500),
    role_id uuid,
    goal_id uuid,
    start_on date,
    due_on date,
    tree_level text check (tree_level is null or tree_level in ('area', 'group', 'project', 'resource', 'archive')),
    wiki_page text check (wiki_page is null or length(wiki_page) between 1 and 300),
    visibility text not null default 'workspace' check (visibility in ('workspace', 'members')),
    next_number int not null default 1,
    position int not null default 0,
    archived_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    version int not null default 1,
    unique (workspace_id, id),
    unique (workspace_id, key),
    foreign key (workspace_id, parent_id) references projects(workspace_id, id) on delete set null (parent_id),
    foreign key (workspace_id, role_id) references life_roles(workspace_id, id) on delete set null (role_id),
    foreign key (workspace_id, goal_id) references goals(workspace_id, id) on delete set null (goal_id),
    check (start_on is null or due_on is null or start_on <= due_on)
);

create index projects_parent_idx on projects (workspace_id, parent_id);
create index projects_role_idx on projects (workspace_id, role_id);
create index projects_goal_idx on projects (workspace_id, goal_id);

create table project_members (
    workspace_id uuid not null,
    project_id uuid not null,
    user_id uuid not null,
    added_by uuid references users(id) on delete set null,
    created_at timestamptz not null default now(),
    primary key (project_id, user_id),
    foreign key (workspace_id, project_id) references projects(workspace_id, id) on delete cascade,
    foreign key (workspace_id, user_id) references workspace_members(workspace_id, user_id) on delete cascade
);

create index project_members_user_idx on project_members (workspace_id, user_id);

create table project_stages (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    project_id uuid not null,
    name text not null check (length(name) between 1 and 40),
    hint text not null default '' check (length(hint) <= 200),
    color text not null default '#9b9b9b' check (color ~ '^#[0-9a-f]{6}$'),
    wip_limit int check (wip_limit between 1 and 999),
    counts_as_done boolean not null default false,
    position int not null default 0,
    created_at timestamptz not null default now(),
    version int not null default 1,
    unique (workspace_id, id),
    unique (project_id, id),
    unique (project_id, name),
    foreign key (workspace_id, project_id) references projects(workspace_id, id) on delete cascade
);

create index project_stages_pos_idx on project_stages (project_id, position);

-- Walk up the project ancestor chain to inherit the nearest assigned life_role.
create or replace function project_role(p uuid) returns uuid language sql stable as $$
    with recursive up(id, parent_id, role_id, depth) as (
        select id, parent_id, role_id, 0 from projects where id = p
        union all
        select pr.id, pr.parent_id, pr.role_id, up.depth + 1
          from projects pr
          join up on pr.id = up.parent_id
         where up.depth < 50
    )
    select role_id from up where role_id is not null order by depth limit 1
$$;

-- Check whether a workspace member can access a project, enforcing inherited members-only visibility.
create or replace function can_access_project(ws_id uuid, p_id uuid, uid uuid) returns boolean language sql stable as $$
    select exists (
        select 1
          from projects p
          join workspace_members m on m.workspace_id = p.workspace_id and m.user_id = uid
         where p.workspace_id = ws_id
           and p.id = p_id
           and (
               m.role = 'owner'
               or not exists (
                   with recursive up(id, parent_id, visibility, depth) as (
                       select id, parent_id, visibility, 0
                         from projects
                        where workspace_id = ws_id and id = p_id
                       union all
                       select pr.id, pr.parent_id, pr.visibility, up.depth + 1
                         from projects pr
                         join up on pr.workspace_id = ws_id and pr.id = up.parent_id
                        where up.depth < 50
                   )
                   select 1 from up
                    where up.visibility = 'members'
                      and not exists (
                          select 1 from project_members pm
                           where pm.workspace_id = ws_id
                             and pm.project_id = up.id
                             and pm.user_id = uid
                      )
               )
           )
    )
$$;

-- Idempotently seed the four default Kanban stages for a project.
create or replace function add_default_stages(ws uuid, p uuid) returns void language sql as $$
    insert into project_stages (workspace_id, project_id, name, hint, color, counts_as_done, position) values
        (ws, p, 'To Do', 'Ready to start', '#9b9b9b', false, 0),
        (ws, p, 'In Progress', 'Active work', '#5a5a5a', false, 1),
        (ws, p, 'Review', 'Awaiting review', '#3a3a3a', false, 2),
        (ws, p, 'Done', 'Counts toward goal progress', '#1b1b1b', true, 3)
    on conflict (project_id, name) do nothing
$$;

create or replace function projects_default_stages() returns trigger language plpgsql as $$
begin
    if new.kind = 'project' and (tg_op = 'INSERT' or old.kind = 'group') then
        if not exists (select 1 from project_stages where project_id = new.id) then
            perform add_default_stages(new.workspace_id, new.id);
        end if;
    end if;
    return null;
end
$$;

create trigger projects_default_stages
    after insert or update of kind on projects
    for each row execute function projects_default_stages();

-- ---------------------------------------------------------------------------
-- 3. Tasks, Assignees, Relations, Activity, Labels, and Notifications
-- ---------------------------------------------------------------------------

create table tasks (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    project_id uuid,
    stage_id uuid,
    number int,
    title text not null check (length(title) between 1 and 500),
    description text not null default '',
    status text not null default 'open'
        check (status in ('open', 'in_progress', 'blocked', 'done', 'delegated', 'deferred', 'cancelled')),
    status_reason text not null default '' check (length(status_reason) <= 300),
    follow_up_on date,
    priority_letter char(1) check (priority_letter in ('A', 'B', 'C')),
    priority_number smallint check (priority_number between 1 and 99),
    urgency smallint check (urgency between 0 and 3),
    major boolean not null default false,
    start_on date,
    planned_on date,
    due_on date,
    estimate_minutes int check (estimate_minutes between 1 and 100000),
    is_milestone boolean not null default false,
    role_id uuid,
    goal_id uuid,
    parent_id uuid,
    origin_task_id uuid,
    created_by uuid references users(id) on delete set null,
    carry_count int not null default 0,
    delegated_to text not null default '' check (length(delegated_to) <= 120),
    recurrence text check (recurrence is null or recurrence in ('daily', 'weekdays', 'weekly', 'monthly', 'yearly')),
    recurrence_until date,
    position int not null default 0,
    completed_at timestamptz,
    archived_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    version int not null default 1,
    unique (workspace_id, id),
    unique (project_id, number),
    foreign key (workspace_id, project_id) references projects(workspace_id, id) on delete cascade,
    foreign key (workspace_id, role_id) references life_roles(workspace_id, id) on delete set null (role_id),
    foreign key (workspace_id, goal_id) references goals(workspace_id, id) on delete set null (goal_id),
    -- NO ACTION checks at statement end: deleting a project cascades both project_stages and tasks cleanly,
    -- while directly deleting a non-empty stage without moving tasks (?moveTo=) is rejected.
    foreign key (workspace_id, stage_id) references project_stages(workspace_id, id) on delete no action,
    foreign key (project_id, stage_id) references project_stages(project_id, id) on delete no action,
    foreign key (workspace_id, parent_id) references tasks(workspace_id, id) on delete cascade,
    foreign key (workspace_id, origin_task_id) references tasks(workspace_id, id) on delete set null (origin_task_id),
    check ((project_id is null) = (number is null)),
    check (start_on is null or due_on is null or start_on <= due_on),
    check (parent_id is null or parent_id <> id),
    check (stage_id is null or project_id is not null),
    check (project_id is null or stage_id is not null)
);

create index tasks_planned_idx on tasks (workspace_id, planned_on);
create index tasks_due_idx on tasks (workspace_id, due_on) where due_on is not null;
create index tasks_role_idx on tasks (workspace_id, role_id);
create index tasks_major_idx on tasks (workspace_id, position) where major;
create index tasks_project_idx on tasks (workspace_id, project_id);
create index tasks_goal_idx on tasks (workspace_id, goal_id);
create index tasks_stage_idx on tasks (project_id, stage_id, position);
create index tasks_stage_ws_idx on tasks (workspace_id, stage_id);
create index tasks_parent_idx on tasks (parent_id);
create index tasks_origin_idx on tasks (origin_task_id);
create index tasks_created_by_idx on tasks (created_by);

create table task_assignees (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    task_id uuid not null,
    kind text not null check (kind in ('user', 'agent')),
    user_id uuid,
    created_at timestamptz not null default now(),
    foreign key (workspace_id, task_id) references tasks(workspace_id, id) on delete cascade,
    foreign key (workspace_id, user_id) references workspace_members(workspace_id, user_id) on delete cascade,
    check ((kind = 'user') = (user_id is not null))
);

create unique index task_assignees_user_uidx on task_assignees (task_id, user_id) where user_id is not null;
create unique index task_assignees_agent_uidx on task_assignees (task_id) where kind = 'agent';
create index task_assignees_user_idx on task_assignees (user_id);

create table task_relations (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    from_task_id uuid not null,
    to_task_id uuid not null,
    kind text not null default 'blocks' check (kind = 'blocks'),
    note text not null default '' check (length(note) <= 200),
    created_at timestamptz not null default now(),
    unique (workspace_id, id),
    unique (from_task_id, to_task_id, kind),
    foreign key (workspace_id, from_task_id) references tasks(workspace_id, id) on delete cascade,
    foreign key (workspace_id, to_task_id) references tasks(workspace_id, id) on delete cascade,
    check (from_task_id <> to_task_id)
);

create index task_relations_to_idx on task_relations (to_task_id);

create table task_activity (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    task_id uuid not null,
    actor_kind text not null check (actor_kind in ('user', 'agent', 'system')),
    actor_user_id uuid references users(id) on delete set null,
    kind text not null check (kind in ('comment', 'change')),
    body text not null default '' check (length(body) <= 8000),
    change jsonb,
    mention_user_ids uuid[] not null default '{}',
    created_at timestamptz not null default now(),
    edited_at timestamptz,
    version int not null default 1,
    unique (workspace_id, id),
    foreign key (workspace_id, task_id) references tasks(workspace_id, id) on delete cascade,
    check ((kind = 'change') = (change is not null)),
    check (kind <> 'comment' or length(btrim(body)) between 1 and 8000)
);

create index task_activity_task_idx on task_activity (task_id, created_at);

create table labels (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    project_id uuid,
    name text not null check (length(name) between 1 and 40),
    color text not null check (color ~ '^#[0-9a-f]{6}$'),
    position int not null default 0,
    created_at timestamptz not null default now(),
    version int not null default 1,
    unique (workspace_id, id),
    foreign key (workspace_id, project_id) references projects(workspace_id, id) on delete cascade
);

create unique index labels_common_name_idx on labels (workspace_id, name) where project_id is null;
create unique index labels_project_name_idx on labels (project_id, name) where project_id is not null;

create table task_labels (
    workspace_id uuid not null references workspaces(id) on delete cascade,
    task_id uuid not null,
    label_id uuid not null,
    primary key (task_id, label_id),
    foreign key (workspace_id, task_id) references tasks(workspace_id, id) on delete cascade,
    foreign key (workspace_id, label_id) references labels(workspace_id, id) on delete cascade
);

create index task_labels_label_idx on task_labels (label_id);

create table notifications (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    user_id uuid not null,
    kind text not null check (kind in ('mention', 'assign', 'comment', 'due', 'status', 'agent')),
    actor_kind text not null check (actor_kind in ('user', 'agent', 'system')),
    actor_user_id uuid references users(id) on delete set null,
    task_id uuid,
    activity_id uuid,
    title text not null check (length(title) <= 300),
    excerpt text not null default '' check (length(excerpt) <= 500),
    due_on date,
    created_at timestamptz not null default now(),
    read_at timestamptz,
    snoozed_until timestamptz,
    hidden_at timestamptz,
    unique (workspace_id, id),
    foreign key (workspace_id, user_id) references workspace_members(workspace_id, user_id) on delete cascade,
    foreign key (workspace_id, task_id) references tasks(workspace_id, id) on delete cascade,
    foreign key (workspace_id, activity_id) references task_activity(workspace_id, id) on delete set null (activity_id)
);

create index notifications_user_idx on notifications (user_id, created_at desc);
create index notifications_visible_idx on notifications (user_id, created_at desc) where hidden_at is null;
create index notifications_unread_idx on notifications (workspace_id, user_id) where read_at is null and hidden_at is null;
create index notifications_user_unread_idx on notifications (user_id) where read_at is null and hidden_at is null;
create unique index notifications_due_uidx on notifications (user_id, task_id, due_on) where kind = 'due';

-- ---------------------------------------------------------------------------
-- 4. Schedule, Goal Steps, Weekly Focus, Records, Inbox, and Activity
-- ---------------------------------------------------------------------------

create table events (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    kind text not null default 'appointment' check (kind in ('appointment', 'block')),
    title text not null check (length(title) between 1 and 300),
    starts_at timestamptz not null,
    ends_at timestamptz not null,
    all_day boolean not null default false,
    recurrence text check (recurrence is null or recurrence in ('daily', 'weekdays', 'weekly', 'monthly', 'yearly')),
    recurrence_until date,
    alarm_minutes int check (alarm_minutes is null or alarm_minutes in (0, 5, 10, 15, 30, 60)),
    role_id uuid,
    task_id uuid,
    location text not null default '',
    note text not null default '',
    hidden_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    version int not null default 1,
    unique (workspace_id, id),
    foreign key (workspace_id, role_id) references life_roles(workspace_id, id) on delete set null (role_id),
    foreign key (workspace_id, task_id) references tasks(workspace_id, id) on delete set null (task_id),
    check (ends_at > starts_at)
);

create index events_time_idx on events (workspace_id, starts_at);
create index events_task_idx on events (workspace_id, task_id) where task_id is not null;
create index events_role_idx on events (workspace_id, role_id);

create table goal_steps (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    goal_id uuid not null,
    title text not null check (length(title) between 1 and 200),
    due_on date,
    task_id uuid,
    project_id uuid,
    event_id uuid,
    done_at timestamptz,
    position int not null default 0,
    created_at timestamptz not null default now(),
    version int not null default 1,
    unique (workspace_id, id),
    foreign key (workspace_id, goal_id) references goals(workspace_id, id) on delete cascade,
    foreign key (workspace_id, task_id) references tasks(workspace_id, id) on delete set null (task_id),
    foreign key (workspace_id, project_id) references projects(workspace_id, id) on delete set null (project_id),
    foreign key (workspace_id, event_id) references events(workspace_id, id) on delete set null (event_id)
);

create index goal_steps_goal_idx on goal_steps (goal_id, position);
create index goal_steps_task_idx on goal_steps (workspace_id, task_id) where task_id is not null;
create index goal_steps_project_idx on goal_steps (workspace_id, project_id) where project_id is not null;
create index goal_steps_event_idx on goal_steps (workspace_id, event_id) where event_id is not null;

-- Weekly focus summary and role-linked weekly commitments (week_start is Sunday, DOW = 0).
create table compass_weeks (
    workspace_id uuid not null references workspaces(id) on delete cascade,
    week_start date not null check (extract(dow from week_start) = 0),
    saw_physical text not null default '' check (length(saw_physical) <= 1000),
    saw_social text not null default '' check (length(saw_social) <= 1000),
    saw_mental text not null default '' check (length(saw_mental) <= 1000),
    saw_spiritual text not null default '' check (length(saw_spiritual) <= 1000),
    saw_done boolean[] not null default '{false,false,false,false}' check (cardinality(saw_done) = 4),
    reflection text not null default '' check (length(reflection) <= 8000),
    version int not null default 1,
    primary key (workspace_id, week_start)
);

create table compass_goals (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    week_start date not null check (extract(dow from week_start) = 0),
    role_id uuid,
    goal_id uuid,
    project_id uuid,
    title text not null check (length(title) between 1 and 200),
    day smallint check (day between 0 and 6),
    done boolean not null default false,
    position int not null default 0,
    created_at timestamptz not null default now(),
    version int not null default 1,
    unique (workspace_id, id),
    foreign key (workspace_id, role_id) references life_roles(workspace_id, id) on delete set null (role_id),
    foreign key (workspace_id, goal_id) references goals(workspace_id, id) on delete set null (goal_id),
    foreign key (workspace_id, project_id) references projects(workspace_id, id) on delete set null (project_id)
);

create index compass_goals_week_idx on compass_goals (workspace_id, week_start, position);
create index compass_goals_project_idx on compass_goals (project_id);

create table record_groups (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    name text not null check (length(name) between 1 and 40),
    position int not null default 0,
    unique (workspace_id, id),
    unique (workspace_id, name)
);

create table records (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    group_id uuid,
    recorded_on date not null,
    title text not null check (length(title) between 1 and 300),
    body text not null default '',
    source text not null default 'manual' check (source in ('manual', 'inbox', 'voice', 'mail', 'compass')),
    next_check_on date,
    resolved_at timestamptz,
    location text not null default '' check (length(location) <= 200),
    attachments jsonb not null default '[]'::jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    version int not null default 1,
    unique (workspace_id, id),
    foreign key (workspace_id, group_id) references record_groups(workspace_id, id) on delete set null (group_id)
);

create index records_date_idx on records (workspace_id, recorded_on);
create index records_group_idx on records (workspace_id, group_id);

create table inbox_items (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    body text not null check (length(body) between 1 and 4000),
    state text not null default 'untriaged'
        check (state in ('untriaged', 'waiting', 'later', 'resolved', 'discarded')),
    next_check_on date,
    resolved_kind text check (resolved_kind in ('task', 'event', 'record', 'goal_step')),
    resolved_id uuid,
    source text check (source is null or length(source) between 1 and 40),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    version int not null default 1,
    unique (workspace_id, id),
    check ((state = 'resolved') = (resolved_kind is not null and resolved_id is not null))
);

create index inbox_state_idx on inbox_items (workspace_id, state, created_at);

create table activity_entries (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    started_at timestamptz not null,
    ended_at timestamptz not null,
    app text not null check (length(app) between 1 and 120),
    detail text not null default '',
    category text not null check (category in ('focus', 'neutral', 'distract')),
    source_category text check (source_category in ('focus', 'neutral', 'distract')),
    role_id uuid,
    project_id uuid,
    task_id uuid,
    attribution text not null default 'none'
        check (attribution in ('none', 'proposed', 'confirmed', 'personal')),
    source text not null default 'recorder'
        check (source in ('recorder', 'timer', 'manual', 'agent')),
    version int not null default 1,
    unique (workspace_id, id),
    foreign key (workspace_id, role_id) references life_roles(workspace_id, id) on delete set null (role_id),
    foreign key (workspace_id, project_id) references projects(workspace_id, id) on delete set null (project_id),
    foreign key (workspace_id, task_id) references tasks(workspace_id, id) on delete set null (task_id),
    check (started_at < ended_at),
    check (attribution <> 'personal' or (role_id is null and project_id is null and task_id is null))
);

create index activity_time_idx on activity_entries (workspace_id, started_at);
create index activity_entries_project_idx on activity_entries (workspace_id, project_id);
create index activity_entries_task_idx on activity_entries (workspace_id, task_id);

create table activity_rules (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references workspaces(id) on delete cascade,
    kind text not null check (kind in ('app', 'site', 'keyword')),
    value text not null check (length(value) between 1 and 200 and value = lower(value)),
    category text check (category in ('focus', 'neutral', 'distract')),
    project_id uuid,
    personal boolean not null default false,
    created_by uuid references users(id) on delete set null,
    created_at timestamptz not null default now(),
    unique (workspace_id, kind, value),
    foreign key (workspace_id, project_id) references projects(workspace_id, id) on delete cascade,
    check (category is not null or project_id is not null or personal),
    check (not (personal and project_id is not null))
);
