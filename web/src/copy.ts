// The words the scenes are played with. Page copy lives in index.html.
import { T } from "./dom.ts";

/** The rant, in case its recordings can't load. Same order and ids as public/voice/voice.json. */
export const RANT: { id: string; text: string }[] = T(
  [
    { id: "r1", text: "又改？" },
    { id: "r2", text: "这都第五版了，还改？" },
    { id: "r3", text: "周五晚上十点才说，早干嘛去了！" },
    { id: "r4", text: "什么叫“感觉不对”？哪儿不对，你倒是说啊！" },
    { id: "r5", text: "五彩斑斓的黑，你给我调一个我看看！" },
    { id: "r6", text: "Logo 再大点，再大点，干脆把公司招牌扛过来得了！" },
    { id: "r7", text: "最后还是用第一版？！" },
    { id: "r8", text: "啊——！！！" },
  ],
  [
    { id: "r1", text: "Another change?" },
    { id: "r2", text: "This is version five. Five." },
    { id: "r3", text: "It's ten p.m. on a Friday! Where was this last week?" },
    { id: "r4", text: "“Make it pop”? Pop how? What does that mean?" },
    { id: "r5", text: "Bigger logo. Bigger! Want me to paint it on your house?" },
    { id: "r6", text: "And now you like the first one?!" },
    { id: "r7", text: "AAAAAAARGH!" },
  ],
);
/** Said after the rant. It has to make sense to someone who has never heard of Buddy, so no rule's trigger here. */
export const ASK = T("Buddy，把我刚刚说的话，改成客气的回复。", "Buddy, turn what I just said into a polite reply.");
/** The answer grows with how much of the rant Buddy heard. */
export const POLITE = T(
  ["收到。请问这次主要想调整哪里？", "收到。方便具体说说哪里需要调整吗？改好周一给您。", "收到。麻烦把要改的地方一次性整理给我，周一给您新版。辛苦啦。"],
  ["Got it! What would you like to adjust?\nKind regards,", "Got it! Could you tell me what feels off? I'll have it ready Monday.\nKind regards,", "Hi! Happy to do another round. Could you send every change in one list? You'll have it Monday.\nKind regards,"],
);

export const VERDICTS = T(
  [[0.08, "就这？"], [0.35, "掉了几根。"], [0.72, "发际线失守了。"], [0.985, "地中海了。"], [2, "秃了，就剩一根。"]],
  [[0.08, "That's it?"], [0.35, "Shed a little."], [0.72, "Receding fast."], [0.985, "Monk mode."], [2, "Bald. One hair left."]],
) as [number, string][];

/** One recording: what was said, the instruction, and what gets typed wherever the instruction sits. */
export interface Tape { tab: string; said: string[]; ask: string; at: number; out: string }
export const TAPES: Tape[] = T(
  [
    { tab: "写成待办", said: ["帮我检查一下代码，", "修复这个问题，", "然后提交。"], ask: "Buddy，写成一个待办标题。", at: 3, out: "[待办] 检查代码，修复问题并提交" },
    { tab: "换种语言", said: ["明天我晚十分钟到，", "你们先开始，", "不用等我。"], ask: "Buddy，翻成日语，客气点。", at: 1, out: "明日は10分ほど遅れます。お待ちいただかなくて大丈夫ですので、先に始めていてください。" },
    { tab: "先定规矩", said: ["今天定了三件事：周五发版，", "下周补测试，", "灰度先开百分之十。"], ask: "Buddy，按会议纪要写。", at: 0, out: "会议纪要\n1. 周五发版\n2. 下周补测试\n3. 灰度先开 10%" },
    { tab: "中途改口", said: ["周三下午三点，", "和设计团队过一下首页。"], ask: "Buddy，不对，周四上午十点。", at: 1, out: "周四上午十点，和设计团队过一下首页。" },
  ],
  [
    { tab: "To-do", said: ["Check the code,", "fix this bug,", "and then commit."], ask: "Buddy, make that a to-do title.", at: 3, out: "[To-do] Review the code, fix the bug, and commit" },
    { tab: "Translate", said: ["I’ll be ten minutes late tomorrow.", "Start without me,", "no need to wait."], ask: "Buddy, polite Japanese.", at: 1, out: "明日は10分ほど遅れます。お待ちいただかなくて大丈夫ですので、先に始めていてください。" },
    { tab: "Set it up first", said: ["Three things: ship Friday,", "add tests next week,", "start the rollout at ten percent."], ask: "Buddy, write meeting notes.", at: 0, out: "Meeting notes\n1. Ship on Friday\n2. Add tests next week\n3. Start the rollout at 10%" },
    { tab: "Change your mind", said: ["Wednesday at 3 p.m.,", "homepage review with design."], ask: "Buddy, no, Thursday at 10.", at: 1, out: "Thursday at 10 a.m., homepage review with design." },
  ],
);

/** What a rule can do to one everyday sentence. */
export const SENTENCE = T("需求又改了，我今晚加班搞定，明早发你。", "They changed the spec again. I’ll fix it tonight and send it in the morning.");
export const RULES: { cue: string; effect: string; out: string }[] = T(
  [
    { cue: "喵", effect: "改成文言文", out: "需求复改。吾今夜秉烛为之，明晨奉上。" },
    { cue: "消消气", effect: "改得客气点", out: "需求有更新，我今晚处理好，明早发给您，辛苦您查收。" },
    { cue: "铁子", effect: "翻成东北话", out: "这需求咋又变了！没事儿，今儿晚上我加个班给它整明白的，明早给你发过去。" },
    { cue: "作诗", effect: "写成俳句", out: "需求又改了\n今夜灯火未曾熄\n明早发给你" },
    { cue: "女人", effect: "改成霸总语气", out: "需求又改？呵。今晚我亲自解决。明早，它会出现在你桌上。" },
    { cue: "提交", effect: "写成 commit 信息", out: "feat: 按新需求调整，明早交付" },
    { cue: "走近科学", effect: "改成纪录片旁白", out: "夜深了。需求，又一次悄悄改变了模样。而他，选择留下。当晨光亮起，一份文件将准时抵达。" },
  ],
  [
    { cue: "forsooth", effect: "make it Shakespeare", out: "The spec, alas, is changed once more. This very night I’ll mend it, and by morn ’tis thine." },
    { cue: "Buddy, chill", effect: "make it polite", out: "The spec has been updated. I’ll have it ready tonight and in your inbox tomorrow morning." },
    { cue: "arr", effect: "make it pirate", out: "Arr, the spec be changed again! I’ll patch her by moonlight and have her in yer port by dawn." },
    { cue: "poem", effect: "make it a haiku", out: "The spec changed again\nTonight I patch by lamplight\nBy dawn it is yours" },
    { cue: "in a world", effect: "make it a movie trailer", out: "In a world where the spec keeps changing… one person stays up all night. Delivery. Tomorrow morning." },
    { cue: "commit it", effect: "make it a commit message", out: "feat: match the updated spec, deliver by morning" },
    { cue: "nature", effect: "make it a wildlife documentary", out: "Night falls. The spec, ever restless, has changed its shape once more. Yet the developer remains. By morning, a file will arrive." },
  ],
);

/** What a snap makes of someone who can't get to the point: the braces stay, typed as after the bar. */
export const RAMBLE = T(
  "那个，我想了一下啊，就是说，{明天的会}呢，其实我觉得吧，可以{改到下午三点，}也不是说非要改，就是{上午大家}好像{都}挺{忙}的，你懂我意思吧{。}",
  "So, um, no pressure, but I was thinking, maybe we could, like, {move tomorrow’s meeting to three?|Move tomorrow’s meeting to three.} Because, you know, I feel like {everyone’s|Everyone’s} kind of {busy in the morning,|busy in the morning.} if that makes sense.",
);

/** What the phone hears, and what it sends. */
export const CALLS: { them: string; said: string; ask: string; out: string }[] = T(
  [
    { them: "修好了吗？", said: "好了好了，别催了。", ask: "Buddy，客气点。", out: "修好了，麻烦你再看一眼。" },
    { them: "妈：怎么不接电话？", said: "在开会，在开会，在开会。", ask: "Buddy，哄哄她。", out: "妈，我在开会呢，一结束就打给你。爱你！" },
    { them: "周六团建，来吗？", said: "不去，打死不去。", ask: "Buddy，委婉点。", out: "周六家里有点事，实在走不开。你们玩得开心！" },
  ],
  [
    { them: "Is it fixed?", said: "Yes, yes, stop asking. ", ask: "Buddy, make it polite.", out: "All fixed! Could you take another look?" },
    { them: "Mom: Why won’t you pick up?", said: "In a meeting. In a MEETING. ", ask: "Buddy, sweet-talk her.", out: "Hi Mom, I’m in a meeting. I’ll call the second it ends. Love you!" },
    { them: "Team-building Saturday. You in?", said: "No. God, no. ", ask: "Buddy, let them down gently.", out: "I can’t make it on Saturday, but have a great time!" },
  ],
);
