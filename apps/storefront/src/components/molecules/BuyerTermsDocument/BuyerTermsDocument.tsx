import {
  buyerTermsIntro,
  buyerTermsSections,
  buyerTermsTitle,
} from "@/data/buyer-terms"

export function BuyerTermsDocument({
  showTitle = true,
}: {
  showTitle?: boolean
}) {
  return (
    <article className="space-y-6" dir="rtl" data-testid="buyer-terms-document">
      {showTitle ? <h1 className="heading-xl">{buyerTermsTitle}</h1> : null}
      <p className="label-md text-secondary">{buyerTermsIntro}</p>
      {buyerTermsSections.map((section) => (
        <section key={section.heading} className="space-y-3">
          <h2 className="heading-sm">{section.heading}</h2>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph.slice(0, 24)} className="label-md leading-7">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
    </article>
  )
}
