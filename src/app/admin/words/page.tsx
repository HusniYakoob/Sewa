import { StateNote } from "@/components/ui/state-artwork";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Icon } from "@/components/ui/icon";
import { formatDate } from "@/i18n/format";
import { addBlockedWord, removeBlockedWord } from "../ads/actions";
import { CardHeading, Notice, PageTitle, rowButton } from "../ui";

/**
 * Words people may not use anywhere on Sewa, on top of the built-in list
 * (English, Sinhala, Tamil and Singlish). Checked whenever text is saved.
 */
export default async function AdminWordsPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin("words");
  if (!ctx) redirect("/home");
  const { data } = await ctx.admin.from("blocked_words").select("word, created_at").order("word");
  const words = (data ?? []) as { word: string; created_at: string }[];

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle
        sub="Sewa already blocks rude words and slurs in English, Sinhala, Tamil and Singlish, and contact details in ads, profiles and reviews. Add more words or short phrases here. They apply at once."
      >
        Blocked Words
      </PageTitle>
      <Card className="p-[15px]">
        <CardHeading sub="Whole words only, so adding a word does not block longer words that contain it.">Add a Word</CardHeading>
        <form action={addBlockedWord} className="mt-3 flex flex-col gap-[9px] sm:flex-row">
          <Input
            name="word"
            required
            minLength={2}
            maxLength={60}
            autoComplete="off"
            placeholder="Word or short phrase"
            aria-label="Word or short phrase"
            className="min-h-11"
          />
          <Button
            size="sm"
            type="submit"
            className={rowButton}
            confirm={{
              title: "Block This Word?",
              body: "Ads, names, reviews and messages that contain it will be refused from now on.",
              confirmLabel: "Block Word",
            }}
          >
            <Icon name="add" /> Add
          </Button>
        </form>
      </Card>

      <Card className="mt-4 p-[15px]">
        <CardHeading sub={`${words.length} added in the console`}>Your List</CardHeading>
        {words.length === 0 ? (
          <StateNote artwork="words" size={48}><p>No words added yet. The built-in list still applies.</p></StateNote>
        ) : (
          <ul className="mt-2 border-t border-border">
            {words.map((w) => (
              <li key={w.word} className="flex min-h-[55px] items-center gap-3 border-b border-border py-1.5">
                <span className="min-w-0 flex-1">
                  <b className="block break-words font-extrabold">{w.word}</b>
                  <small className="text-xs text-muted-foreground">Added {formatDate(w.created_at, "en")}</small>
                </span>
                <form action={removeBlockedWord}>
                  <input type="hidden" name="word" value={w.word} />
                  <Button
                    size="sm"
                    variant="outline"
                    type="submit"
                    className={rowButton}
                    aria-label={`Remove ${w.word}`}
                    confirm={{
                      title: `Allow "${w.word}" Again?`,
                      body: "It comes off your list. Words on the built-in list stay blocked.",
                      confirmLabel: "Remove",
                    }}
                  >
                    Remove
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
