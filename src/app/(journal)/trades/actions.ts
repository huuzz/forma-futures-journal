"use server";
import { revalidatePath } from "next/cache";
import { localStore } from "@/lib/local-store";
import { mutationError } from "@/lib/mutation-error";
import { csvByteLimit } from "@/lib/import-trades";
export async function importTrades(form: FormData) {
  try {
    const file = form.get("csv");
    if (!(file instanceof File) || file.size === 0)
      return { error: "Choose a CSV file containing trades." };
    if (file.size > csvByteLimit) return { error: "Choose a CSV under 512 KB." };
    const csv = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
    const result = await localStore().importTrades(csv);
    revalidatePath("/", "layout");
    return result;
  } catch (error) {
    return { error: mutationError(error) };
  }
}
export async function saveTrade(input: unknown) {
  try {
    const id = await localStore().saveTrade(input);
    revalidatePath("/", "layout");
    return { id };
  } catch (error) {
    return { error: mutationError(error) };
  }
}
export async function deleteTrade(id: string) {
  try {
    await localStore().deleteTrade(id);
    revalidatePath("/", "layout");
    return { success: true };
  } catch (error) {
    return { error: mutationError(error) };
  }
}
