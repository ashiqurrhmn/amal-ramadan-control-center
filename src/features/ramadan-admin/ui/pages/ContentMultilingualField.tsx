import { Input, Label, LOCALES, LOCALE_LABEL, localeTextProps, StatusPill, Textarea } from "@/ui";
import type { Locale, TranslatedLocale } from "../../contracts";
import { MESSAGES } from "../../messages";

export interface MultilingualValues {
  en: string;
  bn?: string;
  ur?: string;
  ar?: string;
}

export interface ContentMultilingualFieldProps {
  idPrefix: string;
  fieldLabel: string;
  multiline?: boolean;
  disabled?: boolean;
  values: MultilingualValues;
  errors?: Partial<Record<Locale, string>>;
  onChange: (locale: Locale, value: string) => void;
}

export function ContentMultilingualField({
  idPrefix,
  fieldLabel,
  multiline = false,
  disabled = false,
  values,
  errors,
  onChange,
}: ContentMultilingualFieldProps) {
  return (
    <fieldset className="space-y-3 rounded-xl border bg-muted/25 p-3.5">
      <legend className="px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        {fieldLabel}
      </legend>

      <div className="space-y-3">
        {LOCALES.map((locale) => {
          const isEnglish = locale === "en";
          const currentVal = isEnglish ? values.en : (values[locale as TranslatedLocale] ?? "");
          const isEmptyTranslation = !isEnglish && currentVal.trim().length === 0;
          const fieldError = errors?.[locale];
          const inputId = `${idPrefix}-${locale}`;
          const errorId = `${inputId}-error`;
          const hintId = `${inputId}-hint`;
          const textProps = localeTextProps(locale);

          return (
            <div key={locale} className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label
                  htmlFor={inputId}
                  className="inline-flex items-center gap-2 text-xs font-semibold"
                >
                  <span className="rounded border bg-card px-1.5 py-0.5 font-mono text-[11px] uppercase">
                    {locale}
                  </span>
                  <span>{LOCALE_LABEL[locale]}</span>
                  <span className="font-normal text-muted-foreground">
                    (
                    {isEnglish
                      ? MESSAGES.content.englishRequiredLabel
                      : MESSAGES.content.optionalTranslationLabel}
                    )
                  </span>
                </Label>

                {isEmptyTranslation ? (
                  <span id={hintId} className="text-xs italic text-muted-foreground">
                    {MESSAGES.content.emptyTranslationHint}
                  </span>
                ) : (
                  <StatusPill tone="good">Filled</StatusPill>
                )}
              </div>

              {multiline ? (
                <Textarea
                  id={inputId}
                  dir={textProps.dir}
                  disabled={disabled}
                  value={currentVal}
                  aria-invalid={Boolean(fieldError)}
                  aria-describedby={fieldError ? errorId : isEmptyTranslation ? hintId : undefined}
                  onChange={(e) => onChange(locale, e.target.value)}
                  className={textProps.className}
                  rows={2}
                />
              ) : (
                <Input
                  id={inputId}
                  dir={textProps.dir}
                  disabled={disabled}
                  value={currentVal}
                  aria-invalid={Boolean(fieldError)}
                  aria-describedby={fieldError ? errorId : isEmptyTranslation ? hintId : undefined}
                  onChange={(e) => onChange(locale, e.target.value)}
                  className={textProps.className}
                />
              )}

              {locale === "ar" ? (
                <p className="text-[11px] text-warn">{MESSAGES.content.arabicReviewerNotice}</p>
              ) : null}

              {fieldError ? (
                <p id={errorId} role="alert" className="text-xs font-medium text-bad">
                  [{LOCALE_LABEL[locale]}] {fieldError}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
