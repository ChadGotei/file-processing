import { relations } from "drizzle-orm";
import { type AnyPgColumn } from "drizzle-orm/pg-core";
import {
    pgTable,
    serial,
    varchar,
    timestamp,
    integer,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
    id: serial("id").primaryKey(),

    name: varchar("name", {
        length: 100,
    }).notNull(),

    email: varchar("email", {
        length: 255,
    }).notNull().unique(),

    password: varchar("password", {
        length: 255,
    }).notNull(),

    driveAvatarId: varchar("avatar_drive_id", {
        length: 255,
    }),

    createdAt: timestamp("created_at")
        .defaultNow()
        .notNull()
});


export const files = pgTable("files", {
    id: serial("id").primaryKey(),

    ownerId: integer("owner_id")
        .notNull()
        .references(() => users.id, {
            onDelete: "cascade",
        }),

    filename: varchar("filename", {
        length: 255,
    }).notNull(),

    folderId: integer("folder_id")
        .references(() => folders.id, {
            onDelete: "set null"
        }),

    mimeType: varchar("mime_type", {
        length: 100,
    }).notNull(),

    size: integer("size").notNull(),

    driveFileId: varchar("drive_file_id", {
        length: 255,
    }).notNull(),

    createdAt: timestamp("created_at")
        .defaultNow()
        .notNull(),
});


export const folders = pgTable("folders", {
    id: serial("id").primaryKey(),

    name: varchar("name", {
        length: 255
    }).notNull(),

    desc: varchar("desc", {
        length: 512
    }),

    ownerId: integer("owner_id")
        .notNull()
        .references(() => users.id, {
            onDelete: "cascade"
        }),

    parentId: integer("parent_id")
        .references((): AnyPgColumn => folders.id, {
            onDelete: "cascade"
        }),

    createdAt: timestamp("created_at")
        .defaultNow()
        .notNull(),

    updatedAt: timestamp("updated_at")
        .defaultNow()
        .notNull()
        .$onUpdate(() => new Date())
})


//? while references are db level relations these "relations" are orm level which helps us in fetching queries and stuff
export const usersRelations = relations(users, ({ many }) => ({
    files: many(files),
    folders: many(folders)
}));

export const filesRelations = relations(files, ({ one }) => ({
    owner: one(users, {
        fields: [files.ownerId],
        references: [users.id],
    }),

    folder: one(folders, {
        fields: [files.folderId],
        references: [folders.id]
    })
}));

export const foldersRelations = relations(folders, ({ one, many }) => ({
    owner: one(users, {
        fields: [folders.ownerId],
        references: [users.id]
    }),

    parent: one(folders, {
        fields: [folders.parentId],
        references: [folders.id],
        relationName: "folderHierarchy"
    }),

    subfolders: many(folders, {
        relationName: "folderHierarchy"
    }),

    files: many(files)
}));