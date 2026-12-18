/**
 * Women's page: perimenopause and menopause section. Carried into the page word for word.
 * Inline formatting in text: **bold** and [link text](/path/). Nothing else.
 */
export type WomenStage = { name: string; when: string; whatHappens: string; commonSymptoms: string };
export type WomenStagesContent = {
  heading: string;
  intro: string[];
  stages: WomenStage[];
  periHeading: string;
  peri: string[];
  menoHeading: string;
  meno: string[];
  optionsHeading: string;
  options: string[];
  optionsNote: string;
  fitHeading: string;
  fit: string[];
  notFitHeading: string;
  notFit: string[];
  pricingHeading: string;
  pricing: { plan: string; price: string; forWho: string }[];
  pricingNote: string;
  faqHeading: string;
  faq: { q: string; a: string }[];
  sources: { label: string; href: string }[];
};

export const WOMEN_STAGES: WomenStagesContent = {
  heading: "Perimenopause and menopause: what's happening and what helps",
  intro: [
    "Most women's hormone symptoms come from one long transition. Estrogen and progesterone rise and fall unevenly for years, then settle low after your last period. Where you are in that transition shapes which symptoms you notice and which options make sense.",
  ],
  stages: [
    { name: "Perimenopause", when: "Often starts in your 40s, sometimes earlier. Lasts about 4 years on average, and up to 10.", whatHappens: "Hormones swing up and down. Periods become irregular.", commonSymptoms: "Irregular or heavier periods, sleep changes, mood swings, hot flashes, brain fog" },
    { name: "Menopause", when: "12 months in a row with no period. The average age in the U.S. is about 51 to 52.", whatHappens: "The ovaries make very little estrogen and progesterone.", commonSymptoms: "Hot flashes, night sweats, poor sleep, low desire, vaginal dryness" },
    { name: "Postmenopause", when: "Every year after menopause.", whatHappens: "Hormone levels stay low.", commonSymptoms: "Symptoms may ease or continue. Bone loss and vaginal and urinary changes become more likely." }
  ],
  periHeading: "Perimenopause",
  peri: [
    "Perimenopause is the stretch before your last period. Because hormone levels swing day to day, a single blood test can look \"normal\" even when your symptoms are real. That is why our hormone specialists look at your symptoms and your cycle history alongside your labs.",
    "Many women in perimenopause notice sleep, mood and focus changes before hot flashes ever start. Progesterone often falls first, and some women find that a plan built around it helps with sleep and mood."
  ],
  menoHeading: "Menopause and after",
  meno: [
    "You reach menopause after 12 months in a row with no period. Hot flashes and night sweats are the best-known symptoms, but poor sleep, low desire, joint aches and vaginal dryness are common too.",
    "Hormone therapy is the most effective treatment for hot flashes and night sweats. For healthy women under 60, or within 10 years of their last period, the benefits of hormone therapy outweigh the risks for most, according to The Menopause Society."
  ],
  optionsHeading: "Treatment options we talk through with you",
  options: [
    "**Estrogen**, often estradiol, for hot flashes, night sweats, sleep and vaginal dryness",
    "**Progesterone**, which protects the lining of the uterus if you take estrogen and still have a uterus, and may help sleep",
    "**Testosterone** in small amounts for some women with low desire",
    "**Thyroid** evaluation, since thyroid problems can look a lot like perimenopause"
  ],
  optionsNote: "\"Bioidentical\" means a hormone with the same structure as the one your body makes, such as estradiol and progesterone. Your hormone specialist explains which form, if any, fits you, and why. Read more in [Is HRT safe?](/is-hrt-safe-what-the-research-actually-say/)",
  fitHeading: "Hormone therapy may be a good fit if you",
  fit: [
    "Have hot flashes, night sweats or sleep problems that affect your days",
    "Are under 60 or within 10 years of your last period",
    "Want a plan that is reviewed and adjusted over time"
  ],
  notFitHeading: "Hormone therapy may not be right if you have a history of",
  notFit: [
    "Breast cancer or another hormone-sensitive cancer",
    "Blood clots, stroke or heart attack",
    "Active liver disease",
    "Unexplained vaginal bleeding"
  ],
  pricingHeading: "Plans for women",
  pricing: [
    { plan: "Perimenopause", price: "$137.97/month", forWho: "Women still having periods, even irregular ones" },
    { plan: "Menopause", price: "$163.97/month", forWho: "Women 12 months or more past their last period" }
  ],
  pricingNote: "Each plan includes medication, ongoing labs and follow-ups with your hormone specialist, as part of a 12-month program. A one-time $297 startup covers your first labs and consultation.",
  faqHeading: "Questions women ask us",
  faq: [
    { q: "How do I know if I'm in perimenopause?", a: "Usually from your age, your symptoms and changes in your periods. Hormone levels swing during perimenopause, so one blood test can look normal. Our hormone specialists look at all three together." },
    { q: "What is bioidentical hormone replacement therapy?", a: "Hormone therapy using hormones with the same structure as the ones your body makes, such as estradiol and progesterone. Your hormone specialist explains which form fits you." },
    { q: "Is hormone therapy safe?", a: "For most healthy women under 60, or within 10 years of their last period, the benefits outweigh the risks, according to The Menopause Society. It is not right for everyone, so your hormone specialist reviews your history first." },
    { q: "Do women need testosterone?", a: "Some do. In small amounts, testosterone can help some women with low desire. Our hormone specialists test for it and include it only when it fits." },
    { q: "Can I start hormone therapy during perimenopause?", a: "Yes. Many women start during perimenopause, when symptoms often begin. Your plan is built around where you are in the transition." }
  ],
  sources: [
    { label: "The 2022 Hormone Therapy Position Statement of The North American Menopause Society", href: "https://pubmed.ncbi.nlm.nih.gov/35797481/" },
    { label: "Menopause basics, Office on Women's Health (womenshealth.gov)", href: "https://womenshealth.gov/article/menopause-basics" },
    { label: "Menopause: what you need to know, MedlinePlus Magazine", href: "https://magazine.medlineplus.gov/article/menopause-what-you-need-to-know" }
  ]
};
