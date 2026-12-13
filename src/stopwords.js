import { normalizeText } from './normalize.js';

// Function words that say nothing about a job or a CV. Stored normalised so a
// lookup on a normalised token is exact.
const ARABIC = `
من في على عن الى الي مع هذا هذه ذلك تلك التي الذي الذين اللذين ما لا لم لن قد كان كانت
يكون تكون هو هي هم هن انت انا نحن له لها لهم به بها منه منها فيه فيها كل بعض غير بين
عند حتى ايضا لكن لكنه او ثم ان اذا كيف متى اين لماذا هل نعم ولا وما ومن وفي وهو وهي
كما منذ خلال بعد قبل حول ضد نحو دون سوف ليس ليست اكثر اقل جدا ربما فقط حيث اذ الان
اي لهذا لذلك عليه عليها اليه اليهم معه معها هؤلاء اولئك نفس ذات ضمن عبر وفق بسبب رغم
انه انها كانوا سيكون تم يتم وقد فقد لقد وقال قال وكان وكذلك اييه هكذا عليك اليك اياك
عنه عنها اليها بنا لنا بذلك لذلك حينما بينما اذا لكننا اننا كي لكي الا سواء بل طبعا
ايها كذا هناك هنا الان بهذا بهذه هذا وهذا وهذه اول ثاني سوف لدي عندي لدينا يوجد
`;

const ENGLISH = `
a an the and or but if then else for of to in on at by with from as is are was were be
been being do does did doing have has had having will would should could can may might must
shall this that these those i you he she it we they them his her its our your their my me us
him who whom which what when where why how all any both each few more most other some such
no nor not only own same so than too very just also into over under about after before
between during through up down out off again further once here there while etc via per
we're you're they're it's that's i'm don't doesn't
`;

// Words that show up in almost every job ad and say nothing about the role.
const BOILERPLATE = `
مطلوب يرجى الرجاء السيرة السيره الذاتية الذاتيه الوظيفة الوظيفه وظيفة وظائف متطلبات
المتطلبات شروط الشروط تفاصيل
please apply applicant applicants candidate candidates responsibilities requirements
position role company description benefits
`;

export const STOPWORDS = new Set(
  `${ARABIC} ${ENGLISH} ${BOILERPLATE}`
    .split(/\s+/)
    .map((word) => normalizeText(word))
    .filter(Boolean)
);
