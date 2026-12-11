import type { Field } from './entry-fields'

/**
 * Corrections and additions on top of the parsed journal.
 *
 * The parser reads the printed page as well as it can, but some pages set their
 * headings, quotations and diagrams as outlines rather than text, and a few
 * exercises need a kind of field the book draws by hand. Anything here wins
 * over the parsed entry.
 */
export type EntryOverride = {
  /** Replaces the parsed heading. */
  title?: string
  /** The page has no diagram, or the parser found something that is not one. */
  hideVisual?: boolean
  /** Text set as outlines beneath a diagram, which cannot be read out of the PDF. */
  caption?: { lines: string[]; author?: string; authorCqw?: number }
  /** Enlarges a diagram that reads too small at the default half panel. */
  visualScale?: number
  /** The page is a diagram alone, with nothing to fill in. */
  hideExercise?: boolean
  /** Replaces the parsed prompts entirely. */
  exercise?: { intro?: string[]; fields: Field[]; outro?: string[] }
  /**
   * Show the diagram again at the top of the exercise.
   *
   * For the few entries whose questions are about something drawn: the
   * artwork sits at the head of the page, and by the time the boxes are on
   * screen the thing being asked about has scrolled away. Kept out of
   * `fields` on purpose, because a field here would shift every answer
   * already saved under the index below it.
   */
  repeatVisual?: boolean
  /** Replaces a printed QR code. */
  link?: { label: string; url: string }
}

/** The four steps of the optimism stairway, weeks 7 and 8. */
const scoreGauge: Field = {
  kind: 'gauge',
  label: 'Based on this, score the likelihood of your ideal outcome happening',
}

/** The assessment behind the motivation check-in, used in weeks 6 and 8. */
const motivationLink = {
  label: 'Take the Light the Fire assessment',
  url: '/assessment/light-the-fire',
}

const motivationFields: Field[] = [
  { kind: 'note', text: 'Add your three results below.' },
  { kind: 'percent', label: 'Control' },
  { kind: 'percent', label: 'Competence' },
  { kind: 'percent', label: 'Connectedness' },
]

export const entryOverrides: Record<number, EntryOverride> = {
  // Week 1
  1: {
    exercise: {
      fields: [
        { kind: 'text', label: 'Describe an experience when your lead behavioural style served you well:' },
        {
          kind: 'text',
          label: 'Describe an experience when your lead behavioural style might have been overdone:',
        },
      ],
    },
  },
  3: {
    title: 'Change the Way You See Things',
    caption: {
      lines: ['We don’t see the world as it is,', 'we see it as we are.'],
      author: 'Anaïs Nin',
    },
  },
  5: { title: 'Expand Your Range' },
  6: { title: 'Tendency, Not Destiny', hideExercise: true },
  // The picker sets up its own fields, so the printed line repeating that below
  // them said the same thing twice.
  8: { hideVisual: true, exercise: { fields: [], outro: [] } },

  // Week 2
  9: { title: 'Living with Intent', hideVisual: true },
  10: {
    title: 'Purpose Isn’t Found, It’s Lived',
    // Each prompt was printed twice over: once as a line of its own and again
    // as the label on the box below it.
    exercise: {
      intro: [],
      outro: [],
      fields: [
        {
          kind: 'line',
          label: 'Revisit your list of values from Entry 8 and select a third value that resonates with you. Value three:',
        },
        { kind: 'text', label: 'Describe how this value might show up in your future actions?' },
        {
          kind: 'line',
          label: 'Over the coming days, set a goal that aligns with your newly chosen value. Goal:',
        },
        { kind: 'text', label: 'What does that experience look like? And how might it play out?' },
      ],
    },
  },
  11: {
    title: 'The Unconscious',
    hideExercise: true,
    caption: { lines: [], author: 'Carl Jung' },
  },

  // Week 3
  16: {
    exercise: {
      intro: [
        'Go back and read your story from Entry 15. Write down any words or phrases you consider to be related to your personal strengths:',
      ],
      fields: [{ kind: 'lines', label: 'Words and phrases', count: 6 }],
    },
  },
  18: { title: 'Play to Your Strengths' },
  20: {
    title: 'That Little Extra',
    caption: {
      lines: ['The difference between ordinary and', 'extraordinary is that little extra.'],
      author: 'Jimmy Johnson',
    },
    hideExercise: true,
  },

  // Week 4
  22: { title: 'Looking Back', hideVisual: true },
  23: {
    title: 'Until You Make the Unconscious Conscious',
    caption: {
      lines: [
        'Until you make the unconscious conscious, it will',
        'direct your life and you will call it fate.',
      ],
      author: 'Carl Jung',
    },
    hideExercise: true,
  },
  24: { hideVisual: true },
  25: {
    title: 'The Things You Are Passionate About',
    caption: {
      lines: ['The things you are passionate about are', 'not random, they are your calling.'],
      author: 'Fabienne Fredrickson',
    },
    hideExercise: true,
  },
  26: { hideVisual: true },
  27: {
    title: 'Elevate the Standard',
    caption: {
      lines: [
        'If you have the same standard as everyone else,',
        'you’ll get the same results as everyone else.',
        'Elevate the standard to change the results.',
      ],
      author: 'Shane Parrish',
    },
    hideExercise: true,
  },

  // Week 5
  29: {
    title: 'The Agile Mind',
    /*
     * Bigger than the default half. The crop used to carry a third of a page
     * of white either side of the triangle, so half the panel was mostly
     * nothing; tight to the ink, half reads small.
     */
    visualScale: 0.68,
    exercise: {
      intro: ['Rate yourself on a scale of 1 to 10 for each question, 1 being low and 10 being high.'],
      fields: [
        { kind: 'scale', label: 'How open and accepting are you towards your thoughts and emotions?' },
        {
          kind: 'scale',
          label: 'How much do you try to push away difficult thoughts or avoid unwanted emotions?',
        },
        {
          kind: 'scale',
          label: 'How much do you engage in behaviours aligned with your values and goals?',
        },
      ],
    },
  },
  // No artwork on this page, only the prompt and its ruled lines. It was put
  // back to even up a week of illustrated rows and it did not read as a
  // picture, it read as a blank page with the question asked twice.
  30: { title: 'Going from Away, Towards', hideVisual: true },
  31: { title: 'The Mind Is Like Water', hideExercise: true },
  32: {
    title: 'Hooked and Reacting Automatically',
    visualScale: 0.68,
    exercise: {
      intro: ['Identify a current challenging situation. Reflect on:'],
      fields: [
        {
          kind: 'text',
          label: 'When you get hooked by your thoughts or feelings, how does that play out?',
        },
        { kind: 'text', label: 'What might dominate your behaviour in self-defeating ways?' },
        { kind: 'text', label: 'What are the long-term costs?' },
        { kind: 'text', label: 'What are the short-term benefits?' },
      ],
    },
  },
  33: {
    title: 'Unhooked and Responding Deliberately',
    visualScale: 0.68,
    exercise: {
      intro: ['Identify a current challenging situation. Reflect on:'],
      fields: [
        {
          kind: 'text',
          label: 'When you unhook yourself from your thoughts or feelings, how does that play out?',
        },
        { kind: 'text', label: 'How might you focus on values and strengths to support unhooking?' },
        { kind: 'text', label: 'What are the long-term benefits?' },
        { kind: 'text', label: 'What are the short-term costs?' },
      ],
    },
  },
  34: { title: 'Where Focus Goes, Energy Flows', hideExercise: true },
  35: {
    exercise: {
      /*
       * No intro. This carried "Shifting our thinking on the spot.", which is
       * the entry's own title said again in sentence case, so the page showed
       * the same words twice capitalised two ways. The line is not on the
       * printed page either; the heading there is the title and nothing else.
       */
      fields: [
        { kind: 'text', label: 'What am I resisting right now, and how can I make space for it?' },
        { kind: 'text', label: 'Be present: what is happening right here, right now, that I can notice fully?' },
        {
          kind: 'text',
          label: 'Do what matters: what small step can I take today that aligns with my values?',
        },
      ],
    },
  },

  // Week 6
  36: {
    link: motivationLink,
    exercise: {
      intro: [],
      fields: [
        ...motivationFields,
        { kind: 'text', label: 'Does this reflect how you feel on a daily basis?' },
        {
          kind: 'text',
          label: 'What’s one small way you could boost your lowest-scoring need this week?',
        },
      ],
    },
  },
  37: { hideVisual: true },
  40: {
    title: 'Motivation Comes from Within',
    caption: { lines: [], author: 'Michael Johnson' },
    // A quotation and nothing to fill in. The attribution was the only text the
    // parser could read, so it became the prompt and the page asked the member
    // to write about a name.
    hideExercise: true,
  },
  41: {
    exercise: {
      intro: [
        'Reach out to someone today. A quick chat, a thoughtful message, or a catch up. Reflect on:',
      ],
      fields: [
        { kind: 'text', label: 'The quality of the interaction:' },
        { kind: 'text', label: 'How it affected your mood:' },
        { kind: 'text', label: 'Your sense of belonging:' },
      ],
      outro: ['No forced cheer, just honest reflection on human connection.'],
    },
  },

  // Week 7, the stairway to optimism
  43: {
    title: 'Stairway to Optimism',
    exercise: {
      fields: [
        { kind: 'line', label: 'Identify an ideal outcome you’re working towards:', step: 1 },
        { kind: 'text', label: 'What’s the best case scenario?' },
        { kind: 'text', label: 'What are the potential obstacles?' },
        scoreGauge,
      ],
      // The gauge carries this line as its own label, so leaving the parsed
      // closing note in place asked the same thing twice on all four steps.
      outro: [],
    },
  },
  44: {
    title: 'Change the Way You Look at Things',
    hideExercise: true,
    caption: { lines: [], author: 'Wayne Dyer' },
  },
  45: {
    title: 'List Your Resources',
    exercise: {
      intro: ['With the challenge from Entry 43 in mind, list your available resources:'],
      fields: [
        { kind: 'text', label: 'Skills:', step: 2 },
        { kind: 'text', label: 'Time:' },
        scoreGauge,
      ],
      // The gauge carries this line as its own label, so leaving the parsed
      // closing note in place asked the same thing twice on all four steps.
      outro: [],
    },
  },
  46: { title: 'The Realistic Optimist', hideExercise: true },
  47: {
    title: 'Build Your Action Plan',
    exercise: {
      fields: [
        { kind: 'text', label: 'Create a detailed action plan for your challenge:', step: 3 },
        { kind: 'text', label: 'For each step, write down how you’ll take full responsibility:' },
        { kind: 'text', label: 'Craft a positive, realistic narrative about your approach:' },
        scoreGauge,
      ],
      // The gauge carries this line as its own label, so leaving the parsed
      // closing note in place asked the same thing twice on all four steps.
      outro: [],
    },
  },
  48: {
    title: 'The Optimistic Side of Life',
    caption: {
      lines: [
        /*
         * One line rather than the book's two. Its break falls after "but I
         * am", which is mid clause, so on screen the line wrapped and left
         * "am" alone on a line of its own. This is prose, so it is better let
         * to wrap where the column ends.
         */
        'I always like to look on the optimistic side of life, but I am realistic enough to know that life is a complex matter.',
      ],
      author: 'Walt Disney',
    },
    hideExercise: true,
  },
  49: {
    exercise: {
      fields: [
        {
          kind: 'text',
          label: 'Recall a past success, what lessons can you apply to your challenge:',
          step: 4,
        },
        { kind: 'text', label: 'What strengths will you draw on?' },
        scoreGauge,
      ],
      // The gauge carries this line as its own label, so leaving the parsed
      // closing note in place asked the same thing twice on all four steps.
      outro: [],
    },
  },

  // Week 8
  51: { title: 'The Direction of One Thought', hideExercise: true },
  52: {
    link: motivationLink,
    exercise: {
      fields: [
        ...motivationFields,
        {
          kind: 'text',
          label: 'Have you noticed any changes in your motivation drivers? (Refer back to Entry 36)',
        },
        { kind: 'text', label: 'One thing you’ll carry forward:' },
      ],
    },
  },
  53: {
    title: 'Control Your Own Destiny',
    hideExercise: true,
    caption: { lines: [], author: 'Jack Welch' },
  },
  54: {
    title: 'Realistic Optimists',
    hideVisual: true,
    exercise: {
      intro: ['Review the ten traits of realistic optimists. For each, rate yourself 1 to 10:'],
      fields: [
        { kind: 'scale', label: 'Selective focus. Disciplined, purposeful, intentional.' },
        { kind: 'scale', label: 'Set realistic goals. Measurable, attainable, structured.' },
        { kind: 'scale', label: 'Keep perspective. Objective, level headed, contextual.' },
        {
          kind: 'scale',
          label: 'Emphasise positives. Strengths based, encouraging, solution oriented.',
        },
        { kind: 'scale', label: 'Use humour. Playful, approachable, relatable.' },
        { kind: 'scale', label: 'Rationality. Logical, reasoned, evidence based.' },
        { kind: 'scale', label: 'Self-improvement. Ambitious, reflective, proactive.' },
        { kind: 'scale', label: 'Experimentation. Innovative, curious, open minded.' },
        {
          kind: 'scale',
          label: 'Personal responsibility. Dependable, self-reliant, integrity focused.',
        },
        { kind: 'scale', label: 'Select their environment. Intentional, selective, thoughtful.' },
        { kind: 'text', label: 'Which traits are your strengths? Which need work?' },
      ],
    },
  },
  55: {
    title: 'The Odds Increase',
    hideExercise: true,
    caption: { lines: [], author: 'James Clear' },
  },

  // Week 9
  // The four support check-ins share one diagram and should be one size. Only
  // entry 60 carried a scale, so the other three rendered a third smaller than
  // their twin for no reason a reader could see.
  57: { visualScale: 0.66 },
  58: {
    visualScale: 0.66,
    exercise: {
      intro: [
        'Think of a recent task that has been difficult to complete. Consider who or what could provide resources or support to assist you.',
      ],
      fields: [
        { kind: 'text', label: 'What led you to select this resource or person?' },
        { kind: 'text', label: 'What was your experience like when seeking support?' },
        { kind: 'text', label: 'What difference did the support make?' },
      ],
    },
  },
  59: { title: 'You Can’t Read the Label from Inside the Bottle', hideExercise: true },
  60: {
    visualScale: 0.66,
    exercise: {
      intro: ['Find an expert or experienced individual to advise you on a current challenge.'],
      fields: [
        { kind: 'text', label: 'What was the most valuable takeaway from their input?' },
        { kind: 'text', label: 'How did their perspective shift your understanding of the situation?' },
        { kind: 'text', label: 'How can you apply this to your challenge?' },
      ],
    },
  },
  61: {
    visualScale: 0.66,
    exercise: {
      intro: ['Ask a trusted friend or mentor for honest, constructive feedback on a current goal or project.'],
      fields: [
        { kind: 'text', label: 'What surprised you about their feedback?' },
        { kind: 'text', label: 'How did this input affect your self-awareness?' },
        { kind: 'text', label: 'How can you leverage their feedback going forward?' },
      ],
    },
  },
  62: { title: 'You Can’t Get to the New Place with the Old Map', hideExercise: true },

  // Week 10
  63: {
    exercise: {
      intro: [
        'Identify four people who could form your core support network. For each person, note what unique expertise they bring, how they complement your strengths and limitations, and how you can nurture the relationship.',
      ],
      fields: [
        {
          kind: 'group',
          label: 'One',
          fields: [
            { kind: 'line', label: 'Name' },
            { kind: 'text', label: 'What they bring, and how you will nurture it:' },
          ],
        },
        {
          kind: 'group',
          label: 'Two',
          fields: [
            { kind: 'line', label: 'Name' },
            { kind: 'text', label: 'What they bring, and how you will nurture it:' },
          ],
        },
        {
          kind: 'group',
          label: 'Three',
          fields: [
            { kind: 'line', label: 'Name' },
            { kind: 'text', label: 'What they bring, and how you will nurture it:' },
          ],
        },
        {
          kind: 'group',
          label: 'Four',
          fields: [
            { kind: 'line', label: 'Name' },
            { kind: 'text', label: 'What they bring, and how you will nurture it:' },
          ],
        },
      ],
    },
  },
  65: {
    exercise: {
      intro: [
        'Today, design a pre-flow ritual that signals your brain it’s time to dive deep. It could be a specific playlist, a brief meditation, or arranging your workspace.',
      ],
      fields: [
        { kind: 'lines', label: 'What steps make up your pre-flow ritual?', count: 5 },
        {
          kind: 'text',
          label:
            'Having established your flow killers (Entry 64), what methods will you take to cut them out?',
        },
      ],
    },
  },
  66: { title: 'Forcing Flow, Allowing Flow', hideExercise: true },
  68: { title: 'Where Skill Meets Challenge', hideExercise: true },
  69: {
    exercise: {
      intro: ['Today, set up your post-flow recovery ritual:'],
      fields: [
        {
          kind: 'text',
          label:
            'What activities can help you unwind and recharge? How does this ritual differ from your usual break time?',
        },
        {
          kind: 'text',
          label: 'How does it affect your energy levels, mood, and ability to re-engage with work?',
        },
      ],
    },
  },

  // Week 11
  71: {
    exercise: {
      fields: [
        { kind: 'line', label: 'What’s a challenge you’ve faced:' },
        {
          kind: 'text',
          label:
            'Think of someone with a different natural behaviour style than yours. How would they have approached the challenge differently?',
        },
      ],
    },
  },
  72: { caption: { lines: [], author: 'Carl Jung' }, hideExercise: true },
  73: {
    title: 'You Vs. Them',
    exercise: {
      intro: ['Refer back to your challenge in Entry 71, analyse the contrast in:'],
      fields: [
        {
          kind: 'group',
          label: 'Your',
          fields: [
            { kind: 'text', label: 'Initial thoughts and actions:' },
            { kind: 'text', label: 'Assumptions made:' },
          ],
        },
        {
          kind: 'group',
          label: 'Their',
          fields: [
            { kind: 'text', label: 'Initial thoughts and actions:' },
            { kind: 'text', label: 'Assumptions made:' },
          ],
        },
        { kind: 'text', label: 'Based on that information, what conclusions can you make?' },
        { kind: 'text', label: 'What future reminder can you give yourself to remain adaptable?' },
      ],
    },
    caption: { lines: [], author: 'Carl Jung' },
  },
  74: {
    title: 'Unlearn to Learn',
    hideExercise: true,
    caption: { lines: [], author: 'Henry David Thoreau' },
  },
  75: { hideVisual: true },
  79: {
    title: 'On the Shoulders of Giants',
    caption: { lines: [], author: 'Isaac Newton' },
    // A quotation and nothing to fill in. The attribution was the only text the
    // parser could read, so it became the prompt and the page asked the member
    // to write about a name.
    hideExercise: true,
  },

  // Titles read off the printed page, where the heading is set as outlines.
  13: { title: 'You Become What You Do' },
  38: { title: 'Extrinsic Is Fleeting, Intrinsic Is Lasting' },
  76: { title: 'What You Can Always Change' },
  81: { title: 'Challenge and Ability' },
  83: {
    title: 'Building the New',
    // Measured against the quotation drawn into the picture: at the default
    // the name stood half again as tall as the line above it.
    caption: { lines: [], author: 'Socrates', authorCqw: 1.55 },
    // A quotation and nothing to fill in. The attribution was the only text the
    // parser could read, so it became the prompt and the page asked the member
    // to write about a name.
    hideExercise: true,
  },
  /*
   * Week 15's two worksheets, rebuilt from the printed page.
   *
   * Both are forms: a repeated block on 102, a question with two boxes under
   * it four times over on 104. The parser reads a page as a run of prompts,
   * so what came through was the labels of those forms in the order the text
   * happened to sit on the page, split across the opening, the prompts and
   * the closing lines, with the questions themselves landing as framing text.
   * Neither entry asked anything a member could answer.
   */
  102: {
    title: 'Daily Boundaries',
    exercise: {
      intro: [
        'Create intentional transition rituals and outline clear boundaries to fully separate work intensity from personal restoration while maintaining excellence in both.',
        'Your daily timeline. Three transitions, in the order they happen.',
      ],
      fields: [
        {
          kind: 'group',
          label: 'One',
          fields: [
            { kind: 'line', label: 'Time:' },
            { kind: 'line', label: 'To:' },
            { kind: 'line', label: 'Mode:' },
            { kind: 'text', label: 'Ritual & cue:' },
            { kind: 'text', label: 'Boundaries & reminders:' },
          ],
        },
        {
          kind: 'group',
          label: 'Two',
          fields: [
            { kind: 'line', label: 'Time:' },
            { kind: 'line', label: 'To:' },
            { kind: 'line', label: 'Mode:' },
            { kind: 'text', label: 'Ritual & cue:' },
            { kind: 'text', label: 'Boundaries & reminders:' },
          ],
        },
        {
          kind: 'group',
          label: 'Three',
          fields: [
            { kind: 'line', label: 'Time:' },
            { kind: 'line', label: 'To:' },
            { kind: 'line', label: 'Mode:' },
            { kind: 'text', label: 'Ritual & cue:' },
            { kind: 'text', label: 'Boundaries & reminders:' },
          ],
        },
      ],
    },
  },
  104: {
    title: 'Seasonal Flexibility',
    exercise: {
      intro: [
        'Different phases require different approaches. Expand your range to thrive in any context.',
      ],
      fields: [
        {
          kind: 'group',
          label: 'Action & drive seasons',
          fields: [
            { kind: 'note', text: 'When might you need to be more forceful and results-oriented?' },
            { kind: 'text', label: 'Implementation phases:' },
            { kind: 'text', label: 'Deadline / event periods:' },
          ],
        },
        {
          kind: 'group',
          label: 'Logical & strategic seasons',
          fields: [
            { kind: 'note', text: 'When might you need to be more analytical and systematic?' },
            { kind: 'text', label: 'Planning periods:' },
            { kind: 'text', label: 'System development:' },
          ],
        },
        {
          kind: 'group',
          label: 'Reflection & resolution seasons',
          fields: [
            { kind: 'note', text: 'When might you need to focus on helping others and reflection?' },
            { kind: 'text', label: 'After intense projects:' },
            { kind: 'text', label: 'During transitions:' },
          ],
        },
        {
          kind: 'group',
          label: 'Collaboration & network seasons',
          fields: [
            { kind: 'note', text: 'When might you need to expand connections and seek input?' },
            { kind: 'text', label: 'Expansion periods:' },
            { kind: 'text', label: 'Complex challenges:' },
          ],
        },
      ],
    },
  },
  // The reflective cycle, one pair of its stages per entry.
  //
  // The line introducing the questions was parsed as a prompt and given a box
  // of its own, so all three pages opened with somewhere to write an answer to
  // an instruction. It stays the first field as a note rather than moving into
  // the intro, which reads the same on the page and leaves the two answers
  // below on the keys they were already saved under.
  85: {
    exercise: {
      fields: [
        { kind: 'note', text: 'Consider an event or situation and answer the following questions (modified from Gibbs, 1988):' },
        { kind: 'text', label: 'Description: Describe what happened:' },
        { kind: 'text', label: 'Feelings: What were you thinking and feeling?' },
      ],
    },
  },
  87: {
    exercise: {
      fields: [
        { kind: 'note', text: 'Consider an event or situation and answer the following questions (modified from Gibbs, 1988):' },
        { kind: 'text', label: 'Evaluation: What was good and bad about the experience?' },
        { kind: 'text', label: 'Analysis: Following further reflection and analysis, what else can you make of the situation?' },
      ],
    },
  },
  89: {
    exercise: {
      fields: [
        { kind: 'note', text: 'Consider an event or situation and answer the following questions (modified from Gibbs, 1988):' },
        { kind: 'text', label: 'Conclusion: What else could you have done?' },
        { kind: 'text', label: 'Action plan: If the same situation occurred again, what would you do?' },
      ],
    },
  },
  86: { title: 'Mind Full or Mindful' },
  88: { title: 'Growth Follows Awareness' },
  90: {
    title: 'Effective Action, Quiet Reflection',
    caption: { lines: [], author: 'Peter Drucker' },
    // A quotation and nothing to fill in. The attribution was the only text the
    // parser could read, so it became the prompt and the page asked the member
    // to write about a name.
    hideExercise: true,
  },
  96: { title: 'Systems, Milestones, Destination' },
  97: { title: 'Think Big, Progress Small' },
  // A chart to plot on, with its axis labels read as things to fill in. "High"
  // and "In flow: out flow:" belong to the drawing, not to the exercise.
  80: {
    title: 'Flow State Autopsy',
    // Both questions are about the two charts, so they come back into view
    // above the boxes rather than being left at the top of the page.
    repeatVisual: true,
    exercise: {
      intro: [
        'Think of an experience where you felt completely in flow, engaged and focused, and one where you felt out of flow, disengaged and distracted. Plot your skill and challenge level on the chart:',
      ],
      fields: [
        {
          kind: 'text',
          label: 'In each experience, draw a line between skill and challenge. What do you notice?',
        },
        { kind: 'text', label: 'What insights can you take moving forward?' },
      ],
    },
  },
  // A quotation, set in full on the page with the attribution under it. The
  // quote landed in the framing text and the name became the only prompt.
  98: {
    caption: {
      lines: [
        'The purpose of setting goals is to win the game. The purpose of building systems is to continue playing the game. True long-term thinking is goal-less thinking. It is not about any single accomplishment. It is about the cycle of endless refinement and continuous improvement.',
        'Ultimately, it is your commitment to the process that will determine your progress.',
      ],
      author: 'James Clear',
    },
    hideExercise: true,
  },
  /*
   * The year grid and the month, both worked rather than looked at.
   *
   * Each was a photograph of the printed page: fifty two weeks of boxes to
   * shade on 99, a month of calendars on 100, and on the platform a member
   * could read either and do nothing with it. 100 went further and said so,
   * telling them the calendars were in their book, which is no use to anybody
   * reading on a screen. The picture goes and the thing itself takes its
   * place. The day headings printed across the calendars had been read as
   * prompts, which is where "Mon tue wed thu fri sat" came from.
   */
  99: {
    title: 'Periodise Your Seasons',
    hideVisual: true,
    exercise: {
      intro: [
        'Anticipate the ebbs and flows of work and wellbeing over the coming year. Identify when to push forward and when to recharge by shading in the boxes.',
      ],
      fields: [
        { kind: 'year', label: 'The year ahead' },
        { kind: 'text', label: 'Looking at the year laid out, what stands out?' },
      ],
    },
  },
  100: {
    title: 'Monthly Rhythms',
    hideVisual: true,
    exercise: {
      intro: [
        'Build restoration into your monthly planning before you need it. Strategic recovery prevents fatigue and amplifies your next sprint.',
      ],
      fields: [{ kind: 'month', label: 'The month ahead' }],
    },
  },
  // The quotation is drawn rather than typed, so only the name came through.
  105: {
    title: 'That Little Extra',
    caption: { lines: [], author: 'Jimmy Johnson' },
    hideExercise: true,
  },
  101: {
    title: 'Wellbeing Is Energy',
    caption: { lines: [], author: 'Owen Eastwood' },
    // A quotation and nothing to fill in. The attribution was the only text the
    // parser could read, so it became the prompt and the page asked the member
    // to write about a name.
    hideExercise: true,
  },
  103: { title: 'The Finish Line Keeps Moving' },
  107: { title: 'Direction Over Speed' },
  /*
   * Week 16's two form pages, and the quotation between them.
   *
   * Neither 108 nor 110 has any artwork on the page, so what the detector
   * found was the form itself: on 108 the milestone labels and the question
   * under them, on 110 bare ruled lines and nothing else. Both were then
   * shown above an exercise asking the same thing again, and on 108 the two
   * milestones had nowhere to be written at all, because the picture of the
   * lines was standing in for them.
   */
  108: {
    title: 'Staying on Track',
    exercise: {
      intro: ['In order to meet your destination, when do you need to hit your milestones?'],
      fields: [
        { kind: 'line', label: 'Milestone 1:' },
        { kind: 'line', label: 'Milestone 2:' },
        {
          kind: 'text',
          label:
            'Are your daily systems helping you get there? If not, how can you make them? If yes, how can you ensure you stick to them?',
        },
      ],
    },
  },
  109: {
    title: 'Do the Verb',
    /*
     * The quotation is drawn into the picture, both halves of it, so setting
     * it again underneath printed it twice. Only the name is set here, at the
     * size of the lettering it stands under rather than the size meant for a
     * caption this component renders.
     */
    caption: { lines: [], author: 'Austin Kleon', authorCqw: 1.96 },
    hideExercise: true,
  },
  110: {
    title: 'Embrace the Seasons',
    hideVisual: true,
    exercise: {
      /* The book sets this with an em dash, which published copy here does not use. */
      intro: [
        'Life moves in cycles: times to push, times to rest. Knowing where you are helps you work with your rhythm, not against it.',
      ],
      fields: [
        {
          kind: 'text',
          label: 'What season are you in right now? How can you fully embrace it and reap its rewards?',
        },
      ],
    },
  },
  111: { title: 'The Happiness of Pursuit' },
}

export function overrideFor(n: number): EntryOverride | null {
  return entryOverrides[n] ?? null
}
