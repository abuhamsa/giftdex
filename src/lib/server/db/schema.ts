import { sql } from 'drizzle-orm';
import {
	type AnySQLiteColumn,
	check,
	index,
	integer,
	primaryKey,
	sqliteTable,
	text,
	uniqueIndex
} from 'drizzle-orm/sqlite-core';

const now = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

/** People who log in through Authentik. Created on their first visit. */
export const users = sqliteTable(
	'users',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		authUid: text('auth_uid').notNull(),
		username: text('username').notNull(),
		name: text('name').notNull(),
		email: text('email'),
		createdAt: text('created_at').notNull().default(now),
		lastSeenAt: text('last_seen_at').notNull().default(now),
		/** reminders come this many days before a birthday or event */
		remindDays: integer('remind_days').notNull().default(7)
	},
	(t) => [uniqueIndex('users_auth_uid').on(t.authUid)]
);

/** A person who gets gifts: one "dex entry". */
export const persons = sqliteTable(
	'persons',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		ownerId: integer('owner_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		nickname: text('nickname'),
		/** avatar emoji; '' = no avatar (initial is shown) */
		emoji: text('emoji').notNull().default('🎁'),
		/** uploaded picture (images.name); wins over the emoji */
		photo: text('photo'),
		color: text('color').notNull().default('pink'),
		/** "MM-DD" or "YYYY-MM-DD" */
		birthday: text('birthday'),
		/** The GiftDex account of this person: never sees this entry (surprise protection). */
		linkedUserId: integer('linked_user_id').references(() => users.id, { onDelete: 'set null' }),
		/** JSON array of category keys ("types") */
		interests: text('interests').notNull().default('[]'),
		/** JSON object, see PersonSizes */
		sizes: text('sizes').notNull().default('{}'),
		likes: text('likes'),
		dislikes: text('dislikes'),
		hasAlready: text('has_already'),
		notes: text('notes'),
		createdAt: text('created_at').notNull().default(now),
		updatedAt: text('updated_at').notNull().default(now)
	},
	(t) => [index('persons_owner').on(t.ownerId)]
);

export const personShares = sqliteTable(
	'person_shares',
	{
		personId: integer('person_id')
			.notNull()
			.references(() => persons.id, { onDelete: 'cascade' }),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		role: text('role', { enum: ['view', 'edit'] }).notNull(),
		createdAt: text('created_at').notNull().default(now)
	},
	(t) => [
		primaryKey({ columns: [t.personId, t.userId] }),
		index('person_shares_user').on(t.userId),
		check('person_shares_role', sql`${t.role} in ('view', 'edit')`)
	]
);

/** A gift idea, collected for one occasion of a person (events). */
export const ideas = sqliteTable(
	'ideas',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		/** always the person of the event; kept here for the access checks and the search index */
		personId: integer('person_id')
			.notNull()
			.references(() => persons.id, { onDelete: 'cascade' }),
		/** Always set by the app. Nullable only because SQLite cannot add a NOT NULL foreign key. */
		eventId: integer('event_id').references((): AnySQLiteColumn => events.id, {
			onDelete: 'cascade'
		}),
		createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
		title: text('title').notNull(),
		description: text('description'),
		url: text('url'),
		site: text('site'),
		image: text('image'),
		priceCents: integer('price_cents'),
		currency: text('currency').notNull().default('CHF'),
		category: text('category').notNull().default('other'),
		/** who gives it (free text: not every giver uses GiftDex), e.g. "Oma" */
		giver: text('giver'),
		status: text('status', { enum: ['idea', 'reserved', 'bought', 'gifted'] })
			.notNull()
			.default('idea'),
		statusBy: integer('status_by').references(() => users.id, { onDelete: 'set null' }),
		statusAt: text('status_at'),
		/** "YYYY-MM-DD", set when status is gifted */
		giftedOn: text('gifted_on'),
		createdAt: text('created_at').notNull().default(now),
		updatedAt: text('updated_at').notNull().default(now)
	},
	(t) => [
		index('ideas_person').on(t.personId),
		index('ideas_event').on(t.eventId),
		check('ideas_status', sql`${t.status} in ('idea', 'reserved', 'bought', 'gifted')`)
	]
);

/** One rating (1-5) per user and idea. */
export const ratings = sqliteTable(
	'ratings',
	{
		ideaId: integer('idea_id')
			.notNull()
			.references(() => ideas.id, { onDelete: 'cascade' }),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		value: integer('value').notNull(),
		createdAt: text('created_at').notNull().default(now)
	},
	(t) => [
		primaryKey({ columns: [t.ideaId, t.userId] }),
		check('ratings_value', sql`${t.value} between 1 and 5`)
	]
);

/** Favorites are personal: everyone marks their own. */
export const favorites = sqliteTable(
	'favorites',
	{
		ideaId: integer('idea_id')
			.notNull()
			.references(() => ideas.id, { onDelete: 'cascade' }),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		createdAt: text('created_at').notNull().default(now)
	},
	(t) => [primaryKey({ columns: [t.ideaId, t.userId] })]
);

export const comments = sqliteTable(
	'comments',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		ideaId: integer('idea_id')
			.notNull()
			.references(() => ideas.id, { onDelete: 'cascade' }),
		userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
		body: text('body').notNull(),
		createdAt: text('created_at').notNull().default(now)
	},
	(t) => [index('comments_idea').on(t.ideaId)]
);

/** Stored images (uploads and link previews). Unused ones are removed after a day. */
export const images = sqliteTable('images', {
	name: text('name').primaryKey(),
	uploadedBy: integer('uploaded_by').references(() => users.id, { onDelete: 'set null' }),
	createdAt: text('created_at').notNull().default(now)
});

/**
 * An occasion of a person, the main entry of the dex: "Petra · Geburtstag", "Michael ·
 * Weihnachten". Ideas are collected under it. Birthdays take their date from the person.
 */
export const events = sqliteTable(
	'events',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		personId: integer('person_id')
			.notNull()
			.references(() => persons.id, { onDelete: 'cascade' }),
		/** key from OCCASIONS */
		occasion: text('occasion').notNull().default('anytime'),
		title: text('title'),
		/** "MM-DD" or "YYYY-MM-DD"; null for birthdays (date of the person) and occasions without date */
		date: text('date'),
		/** every year on that day, otherwise once */
		yearly: integer('yearly', { mode: 'boolean' }).notNull().default(true),
		createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
		createdAt: text('created_at').notNull().default(now)
	},
	(t) => [index('events_person').on(t.personId)]
);

/** Web push subscriptions: one per installed app (device) of a user. */
export const pushSubscriptions = sqliteTable(
	'push_subscriptions',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		endpoint: text('endpoint').notNull(),
		p256dh: text('p256dh').notNull(),
		auth: text('auth').notNull(),
		createdAt: text('created_at').notNull().default(now)
	},
	(t) => [uniqueIndex('push_endpoint').on(t.endpoint), index('push_user').on(t.userId)]
);

/** Reminders already pushed, so each one goes out once per occurrence. */
export const remindersSent = sqliteTable(
	'reminders_sent',
	{
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		/** "birthday:<person id>" or "event:<event id>" */
		ref: text('ref').notNull(),
		/** the date of the occurrence, YYYY-MM-DD */
		due: text('due').notNull(),
		sentAt: text('sent_at').notNull().default(now)
	},
	(t) => [primaryKey({ columns: [t.userId, t.ref, t.due] })]
);

/** Server-generated values, e.g. the VAPID keys for web push. */
export const settings = sqliteTable('settings', {
	name: text('name').primaryKey(),
	value: text('value').notNull()
});

export type User = typeof users.$inferSelect;
export type Person = typeof persons.$inferSelect;
export type Idea = typeof ideas.$inferSelect;
export type Event = typeof events.$inferSelect;
export type Role = 'owner' | 'edit' | 'view';
export type IdeaStatus = Idea['status'];

export interface PersonSizes {
	top?: string;
	bottom?: string;
	shoes?: string;
	ring?: string;
	other?: string;
}
