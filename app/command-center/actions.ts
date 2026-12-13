"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireOwner } from "../../lib/command-center/access";
import { PLACES } from "../../lib/command-center/config";
import { localToday } from "../../lib/command-center/days";
import { addNote, changeSubmissions, removeNote, setDone } from "../../lib/command-center/store";
import { PRODUCTS, SUBMISSION_STATES, type Note, type Place, type Submission, type SubmissionState } from "../../lib/command-center/types";

const idSchema = z.string().min(1).max(200);
const noteSchema = z.object({
  title: z.string().trim().min(1).max(200),
  product: z.enum([...PRODUCTS, "All"]),
  date: z.iso.date().nullable(),
});

export async function tickAction(id: string, done: boolean): Promise<void> {
  await requireOwner();
  await setDone(idSchema.parse(id), z.boolean().parse(done));
}

export async function addNoteAction(input: Omit<Note, "id">): Promise<Note> {
  await requireOwner();
  const note = { id: randomUUID(), ...noteSchema.parse(input) };
  await addNote(note);
  return note;
}

export async function removeNoteAction(id: string): Promise<void> {
  await requireOwner();
  await removeNote(idSchema.parse(id));
}

const stateSchema = z.enum(SUBMISSION_STATES);
const submissionSchema = z.object({
  product: z.enum([...PRODUCTS, "All"]),
  place: z.enum(Object.keys(PLACES) as [Place, ...Place[]]),
  version: z.string().trim().min(1).max(60),
  note: z.string().trim().max(200).nullable(),
  state: stateSchema,
  since: z.iso.date(),
});

export async function addSubmissionAction(input: Omit<Submission, "id">): Promise<Submission[]> {
  await requireOwner();
  const item = { id: randomUUID(), ...submissionSchema.parse(input) };
  return changeSubmissions((items) => [...items, item]);
}

export async function moveSubmissionAction(id: string, state: SubmissionState): Promise<Submission[]> {
  await requireOwner();
  const [known, next] = [idSchema.parse(id), stateSchema.parse(state)];
  return changeSubmissions((items) => items.map((item) => (item.id === known ? { ...item, state: next, since: localToday() } : item)));
}

export async function removeSubmissionAction(id: string): Promise<Submission[]> {
  await requireOwner();
  const known = idSchema.parse(id);
  return changeSubmissions((items) => items.filter((item) => item.id !== known));
}
