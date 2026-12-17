/** Demo content only. These modules are examples for Nurche Learn and are NOT Nurche's official curriculum. */

const DEMO_NOTE = "> **Demo content.** Written as an example for Nurche Learn. It is not official Nurche training material.\n\n";

export interface SeedModule {
  key: string;
  title: string;
  description: string;
  content: string;
  resources?: { title: string; url: string; resource_type: "video" | "document" | "other" }[];
}

export const MODULES: SeedModule[] = [
  {
    key: "intro",
    title: "Introduction to Nurche",
    description: "Who Nurche is for, how a class is organised, and what a teacher is there to do.",
    content: `${DEMO_NOTE}## Why this module
Before you meet children, it helps to know what a Nurche class is meant to feel like.

## The idea in one line
Nurche runs live online classes for children from LKG to Grade 8. Instead of handing over answers, a teacher creates a situation, asks good questions and helps children explore different possibilities.

## What a class looks like
- Small groups of up to five children, so every child can be heard.
- 60-minute live classes, usually two a week.
- Games, stories and challenges rather than lectures.

## Your role
You are a guide. You listen more than you talk, you invite quiet children without pressuring them, and you help the group reflect on what worked.

## Reflect
Think of a time someone helped you learn by asking a question instead of telling you the answer. What did they do?`,
    resources: [{ title: "Nurche website", url: "https://www.nurche.com", resource_type: "other" }],
  },
  {
    key: "lifeskills",
    title: "Understanding Life Skills Education",
    description: "What we mean by skills for everyday life, and how they differ from textbook knowledge.",
    content: `${DEMO_NOTE}## Skills, not only subjects
School builds a foundation. Life-skills education gives children chances to *use* what they know in everyday situations.

## Three questions to keep in mind
- When something does not work, can the child think of another way and try again?
- When they have an idea, can they share it clearly and listen to other ideas?
- When people disagree, can they understand another view and find a way forward?

## Skills you will see in class
1. Thinking independently
2. Expressing ideas confidently
3. Participating actively with others

## In practice
Choose one activity from your next class and name the life skill it practises. Say it in a sentence a child would understand.`,
  },
  {
    key: "activity",
    title: "Activity-Based Learning",
    description: "Designing a short activity that lets children experience an idea before it is explained.",
    content: `${DEMO_NOTE}## The cycle
Experience → Try → Reflect → Try again → Apply.

## Experience
Start with a story, game or challenge. Keep the setup under two minutes.

## Try
Let each child make a choice or share an idea. Wait. Silence is useful thinking time.

## Reflect
Ask: *What worked? Why do you think so?* Accept short, honest answers.

## Try again and apply
Give a second round where children improve their approach, then connect it to something from their day.

## Checklist for a good activity
- Clear in one sentence
- Every child has something to do
- There is more than one reasonable answer
- It ends with a reflection, not a score`,
    resources: [
      { title: "Search: activity-based learning (YouTube)", url: "https://www.youtube.com/results?search_query=activity+based+learning+for+kids", resource_type: "video" },
    ],
  },
  {
    key: "communication",
    title: "Effective Communication with Children",
    description: "Speaking, listening and questioning in a way that helps children think and speak up.",
    content: `${DEMO_NOTE}## Speak simply
Short sentences, one idea at a time, a friendly pace. Check understanding by asking a child to say it back in their own words.

## Listen fully
Look at the child who is speaking, nod, and let them finish. Resist the urge to fix their sentence immediately.

## Ask open questions
- Instead of "Is this right?", try "How did you decide?"
- Instead of "Any questions?", try "What could we try next?"

## Praise what you can see
"You changed your plan when the first one did not work" teaches more than "Good job".

## Practice
Rewrite three of your usual closed questions as open questions.`,
  },
  {
    key: "confidence",
    title: "Building Children's Confidence",
    description: "Creating a class where it is safe to be wrong, and where quiet children can take part.",
    content: `${DEMO_NOTE}## Confidence grows from small wins
Give every child a first task they can do. Build up from there.

## Make mistakes ordinary
Say your own mistakes out loud: "I got that wrong, let me try another way." Children copy how adults handle errors.

## Quiet children
They are welcome. Offer different ways to take part: speaking, typing in chat, showing a drawing, choosing between two options. Never pressure a child to perform before they are ready.

## Notice and name
Tell a child exactly what they did well, and later, how that helped the group.

## Reflect
Which child in your last class spoke least? What is one small way you could invite them next time?`,
  },
  {
    key: "independent",
    title: "Encouraging Independent Thinking",
    description: "Guiding children to their own answers with prompts instead of explanations.",
    content: `${DEMO_NOTE}## Resist the shortcut
When a child is stuck, the quickest help is the answer. The more useful help is a prompt.

## A ladder of prompts
1. Wait a few seconds.
2. "What have you tried so far?"
3. "What do you notice?"
4. "What would happen if…?"
5. Offer a smaller step, never the whole solution.

## Example challenge
Five children want to play different games. How could the group decide fairly? Do not suggest the method; ask them to propose two.

## After the activity
Ask each child to explain their reasoning in one sentence.`,
  },
  {
    key: "engagement",
    title: "Classroom Engagement",
    description: "Keeping an online class of five children active, curious and present.",
    content: `${DEMO_NOTE}## Online is different
Attention drifts faster on a screen. Plan for movement, variety and frequent turns.

## Techniques
- Change the mode every 8 to 10 minutes: talk, draw, move, vote.
- Use names often and invite each child by turn.
- Keep your slides sparse; let the children's ideas fill the space.

## Reading the room
A muted microphone for too long, a wandering gaze or one-word answers all mean it is time to change pace.

## Close well
End with each child sharing one thing they tried or noticed.`,
  },
  {
    key: "groups",
    title: "Managing Group Activities",
    description: "Setting roles, rules and fairness so groups work well together.",
    content: `${DEMO_NOTE}## Before the activity
State the goal, the time, and what a good result looks like. Give each child a clear role.

## During
- Check in with each group early.
- Notice who is dominating and who is quiet.
- Step in with a question, not a ruling.

## When children disagree
Teach a simple routine: each child states their idea, the group asks one question about each, then they choose a method (vote, combine, or try both).

## Afterwards
Ask the group how well they worked together and what they would change.`,
  },
  {
    key: "needs",
    title: "Understanding Different Learning Needs",
    description: "Noticing that children learn at different speeds and in different ways, and adapting calmly.",
    content: `${DEMO_NOTE}## Every child is different
Some children think aloud, some need time, some prefer to draw or build. None of these is wrong.

## Adapting
- Offer two ways to answer.
- Give extra thinking time before inviting a response.
- Break a task into smaller steps for children who need it.
- Offer a stretch question for children who finish early.

## What to avoid
Comparing children, labelling them, or letting the quickest voice set the pace.

## Talk to parents and the team
If you notice something that worries you, note it factually and raise it with the Nurche team. You are not expected to diagnose.`,
  },
  {
    key: "prepare",
    title: "Preparing for Live Classes",
    description: "A practical checklist for your technology, your plan and your first five minutes.",
    content: `${DEMO_NOTE}## The day before
- Read the class plan and decide your three key questions.
- Prepare materials and test any shared screen content.

## Fifteen minutes before
- Check camera, microphone, internet and lighting.
- Open the activity, keep a backup ready.
- Have the attendance list at hand.

## The first five minutes
Greet each child by name, set the goal of the day in one sentence, and start with a quick warm-up so everyone speaks early.

## After the class
Write two lines: what worked, and what you will change next time.`,
  },
];

export interface SeedTeacher {
  tag: string;
  name: string;
  phone: string | null;
  /** [module key, status, days ago assigned, days ago completed, due offset days (relative to now), note] */
  work: { module: string; status: "pending" | "in_progress" | "completed"; assignedDaysAgo: number; completedDaysAgo?: number; dueInDays?: number; note?: string }[];
}

export const TEACHERS: SeedTeacher[] = [
  {
    tag: "ananya",
    name: "Ananya Rao",
    phone: "+91 98450 11001",
    work: [
      { module: "intro", status: "completed", assignedDaysAgo: 30, completedDaysAgo: 27, note: "I now understand Nurche is about guiding children to their own answers. I will open my first class with a question instead of an explanation, and keep my talking time short." },
      { module: "lifeskills", status: "completed", assignedDaysAgo: 30, completedDaysAgo: 25, note: "The three questions (try again, share and listen, find a way forward) are a good lens. I plan to name the life skill at the end of each activity so children can say it back." },
      { module: "activity", status: "completed", assignedDaysAgo: 28, completedDaysAgo: 22, note: "I liked the Experience, Try, Reflect, Try again, Apply cycle. I will redesign my sorting game so there is a second round where children improve their approach." },
      { module: "prepare", status: "completed", assignedDaysAgo: 20, completedDaysAgo: 15, note: "The fifteen-minute checklist is practical. I made a printed copy and tested my backup activity. I will write two lines after every class about what to change." },
    ],
  },
  {
    tag: "rohan",
    name: "Rohan Mehta",
    phone: "+91 98450 11002",
    work: [
      { module: "intro", status: "completed", assignedDaysAgo: 24, completedDaysAgo: 20, note: "Key takeaway: small groups mean every child can speak. I will learn all five names before the first class and invite each child by turn." },
      { module: "communication", status: "completed", assignedDaysAgo: 24, completedDaysAgo: 16, note: "I rewrote my closed questions as open ones, for example 'Is this right?' became 'How did you decide?'. I will practise this in my demo class and record how children respond." },
      { module: "confidence", status: "in_progress", assignedDaysAgo: 12 },
      { module: "independent", status: "pending", assignedDaysAgo: 5 },
      { module: "engagement", status: "pending", assignedDaysAgo: 5, dueInDays: 7 },
    ],
  },
  {
    tag: "meera",
    name: "Meera Iyer",
    phone: null,
    work: [
      { module: "intro", status: "completed", assignedDaysAgo: 18, completedDaysAgo: 14, note: "I appreciated the point that quiet children are welcome and should never be pushed to perform. I will give them choices about how to take part." },
      { module: "groups", status: "pending", assignedDaysAgo: 14, dueInDays: -3 },
      { module: "needs", status: "pending", assignedDaysAgo: 6, dueInDays: 10 },
    ],
  },
  {
    tag: "kabir",
    name: "Kabir Shah",
    phone: "+91 98450 11004",
    work: [
      { module: "intro", status: "in_progress", assignedDaysAgo: 9 },
      { module: "lifeskills", status: "pending", assignedDaysAgo: 9 },
      { module: "prepare", status: "pending", assignedDaysAgo: 4, dueInDays: 5 },
    ],
  },
  {
    tag: "sana",
    name: "Sana Qureshi",
    phone: "+91 98450 11005",
    work: [],
  },
];
