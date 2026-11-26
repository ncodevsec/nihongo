import { useCallback, useEffect, useMemo, useState } from "react";
import { shuffle } from "../lib/utils.js";
import { useHotkeys } from "../hooks/useHotkeys.js";
import { t, pickLang } from "../lib/i18n.js";
import {
	ToggleChip,
	StarFilterButton,
	ShuffleButton,
	SortControl,
} from "./FilterControls.jsx";
import { makeItemComparator, indexMap } from "../lib/sortItems.js";
import {
	classifyPartOfSpeech,
	POS_CATEGORIES,
	classifyCounting,
	COUNTING_CATEGORIES,
} from "../lib/vocabClassify.js";

import GroupCategoryTabs from "./GroupCategoryTabs.jsx";
import { vocabKanjiGroupCounts } from "../lib/categoryCounts.js";
import { RADICAL_CATEGORIES, radicalKeyOf } from "../data/kanji-radicals.js";
import Furigana from "./Furigana.jsx";
import FlipCard from "./FlipCard.jsx";
import LeveledKanji from "./LeveledKanji.jsx";

// Largest size (up to maxRem) at which `text` still fits the flashcard on
// ONE line, the same approach the Transform tab's cards use: CJK glyphs
// are about 1em wide, so cap the font size at (card width) / (character
// count) instead of letting long vocabulary words wrap to several lines.
const fitStyle = (text, maxRem) => ({
	fontSize: `min(${maxRem}rem, calc((min(100vw, 32rem) - 4.5rem) / ${Math.max(String(text).length, 1)}))`,
});

export default function Study({
	moduleKey,
	kanjiData,
	categories,
	progress,
	setLearned,
	settings,
	isActive = true,
	favorites = {},
	toggleFavorite = () => {},
	level,
}) {
	const lang = settings.uiLang;
	const T = (k) => t(lang, k);

	const isVocab = moduleKey === "vocabulary";
	const showWord = isVocab ? settings.showVocabKanji : true;
	const showMeaning = isVocab ? true : settings.showKanjiBn;
	const meaningText = (item) =>
		isVocab && settings.vocabLang === "en"
			? item.meaningEn || item.meaning
			: item.meaning;

	const [groupBy, setGroupBy] = useState("lesson"); // 'lesson' | 'pos' (vocab only)
	const [selectedCategories, setSelectedCategories] = useState([]); // [] = all
	const [onlyUnlearned, setOnlyUnlearned] = useState(false);
	const [onlyStarred, setOnlyStarred] = useState(false);
	const [reverse, setReverse] = useState(false);
	const [shuffled, setShuffled] = useState(true);
	// Sorting only shapes the deck in serial mode (choosing a sort switches
	// to serial); shuffled decks stay random.
	const [sortBy, setSortBy] = useState("lesson");
	const [sortDir, setSortDir] = useState("asc");
	const [index, setIndex] = useState(0);
	const [flipped, setFlipped] = useState(false);

	useEffect(() => {
		setIndex(0);
		setFlipped(false);
		setGroupBy("lesson");
		setSelectedCategories([]);
		setOnlyUnlearned(false);
		setOnlyStarred(false);
		setSortBy("lesson");
		setSortDir("asc");
	}, [kanjiData]);

	const availableCategories = useMemo(() => {
		const used = new Set(kanjiData.map((k) => k.category));
		return categories.filter((c) => used.has(c.key));
	}, [kanjiData, categories]);

	const availablePosCategories = useMemo(() => {
		if (!isVocab) return [];
		const used = new Set(kanjiData.map((k) => classifyPartOfSpeech(k)));
		return POS_CATEGORIES.filter((c) => used.has(c.key));
	}, [kanjiData, isVocab]);

	const availableCountingCategories = useMemo(() => {
		if (!isVocab) return [];
		const used = new Set(
			kanjiData.map((k) => classifyCounting(k)).filter(Boolean),
		);
		return COUNTING_CATEGORIES.filter((c) => used.has(c.key));
	}, [kanjiData, isVocab]);

	const groupCounts = useMemo(
		() => vocabKanjiGroupCounts(kanjiData, isVocab),
		[kanjiData, isVocab],
	);

	const availableRadicalCategories = useMemo(() => {
		if (isVocab) return [];
		const used = new Set(kanjiData.map((k) => radicalKeyOf(k)));
		return RADICAL_CATEGORIES.filter((c) => used.has(c.key));
	}, [kanjiData, isVocab]);

	const categoryOf = useCallback(
		(item) => {
			if (groupBy === "pos") return classifyPartOfSpeech(item);
			if (groupBy === "count") return classifyCounting(item);
			if (groupBy === "radical") return radicalKeyOf(item);
			return item.category;
		},
		[groupBy],
	);

	// Snapshot of which ids belong in the current run, and their order.
	// Deliberately NOT recomputed just because `progress`/`favorites`
	// change afterward — marking a card learned or starred mid-session
	// must not shrink or reorder the run out from under the person; only
	// changing the filter controls themselves, the shuffle/serial toggle,
	// or switching module/level rebuilds it.
	const [order, setOrder] = useState(() => {
		const ids = kanjiData.map((k) => k.id);
		return shuffled ? shuffle(ids) : ids;
	});

	const rebuildOrder = useCallback(
		(useShuffled) => {
			let list = kanjiData;
			if (selectedCategories.length > 0) {
				list = list.filter((k) => selectedCategories.includes(categoryOf(k)));
			}
			if (onlyUnlearned) list = list.filter((k) => !progress[k.id]?.learned);
			if (onlyStarred) list = list.filter((k) => favorites[k.id]);
			if (!useShuffled && !(sortBy === "lesson" && sortDir === "asc")) {
				list = [...list].sort(
					makeItemComparator({
						sortBy,
						sortDir,
						lessonIndex: indexMap(categories),
						meaningText,
						lang,
						progress,
					}),
				);
			}
			const ids = list.map((k) => k.id);
			return useShuffled ? shuffle(ids) : ids;
		},
		[kanjiData, selectedCategories, categoryOf, onlyUnlearned, onlyStarred, progress, favorites, sortBy, sortDir, categories, lang, settings.vocabLang, isVocab],
	);

	useEffect(() => {
		setOrder(rebuildOrder(shuffled));
		setIndex(0);
		setFlipped(false);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [kanjiData, selectedCategories, onlyUnlearned, onlyStarred]);

	useEffect(() => {
		setOrder(rebuildOrder(shuffled));
		setIndex(0);
		setFlipped(false);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [shuffled, sortBy, sortDir]);

	const deck = useMemo(() => {
		const byId = new Map(kanjiData.map((k) => [k.id, k]));
		return order.map((id) => byId.get(id)).filter(Boolean);
	}, [order, kanjiData]);

	useEffect(() => {
		setSelectedCategories([]);
	}, [groupBy]);

	useEffect(() => {
		if (index >= deck.length) setIndex(0);
	}, [deck.length, index]);

	const card = deck[index];
	const cat =
		card &&
		(groupBy === "pos"
			? POS_CATEGORIES.find((c) => c.key === classifyPartOfSpeech(card))
			: groupBy === "count"
				? COUNTING_CATEGORIES.find(
						(c) => c.key === classifyCounting(card),
					)
				: groupBy === "radical"
					? RADICAL_CATEGORIES.find((c) => c.key === radicalKeyOf(card))
					: categories.find((c) => c.key === card.category));

	const goNext = useCallback(() => {
		setFlipped(false);
		setIndex((i) => (i + 1 < deck.length ? i + 1 : 0));
	}, [deck.length]);

	const goPrev = useCallback(() => {
		setFlipped(false);
		setIndex((i) => (i - 1 >= 0 ? i - 1 : deck.length - 1));
	}, [deck.length]);

	const mark = useCallback(
		(learned) => {
			if (!card) return;
			setLearned(card.id, learned);
			goNext();
		},
		[card, setLearned, goNext],
	);

	useHotkeys(
		useCallback(
			(e) => {
				if (!isActive) return;
				if (
					e.target.tagName === "SELECT" ||
					e.target.tagName === "INPUT"
				)
					return;
				if (e.key === " ") {
					e.preventDefault();
					setFlipped((f) => !f);
				} else if (e.key === "ArrowRight") goNext();
				else if (e.key === "ArrowLeft") goPrev();
				else if (e.key.toLowerCase() === "l") mark(true);
				else if (e.key.toLowerCase() === "r") mark(false);
			},
			[isActive, goNext, goPrev, mark],
		),
	);

	const isLearned = card ? !!progress[card.id]?.learned : false;
	const frontText = card ? (showWord ? card.kanji : card.reading) : "";

	const sortOptions = [
		{ key: "lesson", label: T("sortLesson") },
		...(isVocab
			? [
					{ key: "pos", label: T("groupByPos") },
					{ key: "count", label: T("groupByCount") },
				]
			: [{ key: "radical", label: T("groupByRadical") }]),
		{ key: "word", label: T("sortWord") },
		{ key: "reading", label: T("sortReading") },
		...(showMeaning ? [{ key: "meaning", label: T("sortMeaning") }] : []),
		{ key: "status", label: T("sortStatus") },
	];

	const filterRow = (
		<div className="flex flex-wrap items-center gap-2 mb-4 text-xs">
			<GroupCategoryTabs
				groups={
					isVocab
						? [
								{ key: "lesson", label: T("groupByLesson"), categories: availableCategories, ...groupCounts.lesson },
								{ key: "pos", label: T("groupByPos"), categories: availablePosCategories, ...groupCounts.pos },
								{ key: "count", label: T("groupByCount"), categories: availableCountingCategories, ...groupCounts.count },
							]
						: [
								{ key: "lesson", label: T("groupByLesson"), categories: availableCategories, ...groupCounts.lesson },
								{ key: "radical", label: T("groupByRadical"), categories: availableRadicalCategories, ...groupCounts.radical },
							]
				}
				active={groupBy}
				onActiveChange={setGroupBy}
				selected={selectedCategories}
				onSelectedChange={setSelectedCategories}
				lang={lang}
				allLabel={T("allCategories")}
			/>

			<ToggleChip
				active={onlyUnlearned}
				onClick={() => setOnlyUnlearned((v) => !v)}
				title={T("onlyUnlearned")}
			>
				{T("onlyUnlearned")}
			</ToggleChip>

			<StarFilterButton
				active={onlyStarred}
				onClick={() => setOnlyStarred((v) => !v)}
				labelOn={T("onlyStarred")}
				labelOff={T("onlyStarred")}
			/>

			<button
				onClick={() => {
					setReverse((v) => !v);
					setFlipped(false);
				}}
				aria-pressed={reverse}
				title={T("reverseRecall")}
				className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 border font-bengali font-medium ${
					reverse
						? "bg-shu text-washi border-shu"
						: "bg-paper dark:bg-night-paper text-ink-muted dark:text-night-ink-muted border-ai-line dark:border-night-line hover:border-shu/50"
				}`}
			>
				<svg
					viewBox="0 0 24 24"
					className="w-3.5 h-3.5 shrink-0"
					fill="none"
					stroke="currentColor"
					strokeWidth="2"
					strokeLinecap="round"
					strokeLinejoin="round"
					aria-hidden="true"
				>
					<polyline points="17 1 21 5 17 9" />
					<path d="M3 11V9a4 4 0 014-4h14" />
					<polyline points="7 23 3 19 7 15" />
					<path d="M21 13v2a4 4 0 01-4 4H3" />
				</svg>
				{T("reverseRecall")}
			</button>

			<div className="ml-auto flex flex-wrap items-center gap-2">
				<SortControl
					label={T("sortBy")}
					value={sortBy}
					options={sortOptions}
					onChange={(v) => {
						setSortBy(v);
						setShuffled(false);
					}}
					dir={sortDir}
					onToggleDir={() => {
						setSortDir((d) => (d === "asc" ? "desc" : "asc"));
						setShuffled(false);
					}}
					labelAsc={T("sortAsc")}
					labelDesc={T("sortDesc")}
				/>
				<ShuffleButton shuffled={shuffled} onToggle={() => setShuffled((v) => !v)} label={T("shuffle")} serialLabel={T("serial")} />
			</div>
		</div>
	);

	if (!card) {
		return (
			<div className="max-w-lg mx-auto">
				{filterRow}
				<div className="text-center py-16 font-bengali text-ink-muted dark:text-night-ink-muted">
					{T("noItemsInFilter")}
				</div>
			</div>
		);
	}

	// Card faces: word side (Japanese) and meaning side. Normal mode shows the word
	// first; reverse recall shows the meaning first. FlipCard animates between them.
	const wordSide = (
						<div className="min-h-[260px] flex flex-col items-center justify-center gap-3 py-8">
							<div
								className={`font-mincho text-ink dark:text-night-ink text-center px-4 ${
									isVocab ? "whitespace-nowrap" : "break-words text-6xl sm:text-7xl"
								}`}
								style={isVocab ? fitStyle(frontText, 3) : undefined}
							>
								{showWord && (isVocab || reverse) ? (
									<Furigana
										text={frontText}
										reading={card.reading}
										show={settings.showFurigana}
										level={level}
									/>
								) : (
									<LeveledKanji text={frontText} level={level} />
								)}
							</div>
							{showWord && isVocab && !settings.showFurigana && (
								<div className="font-mincho text-lg text-ai dark:text-ai-glow">
									{card.reading}
								</div>
							)}
							{isVocab && reverse && card.romaji && (
								<div className="font-mono text-sm text-ink-muted dark:text-night-ink-muted">
									{card.romaji}
								</div>
							)}
							{!isVocab && reverse && !settings.showFurigana && (
								<div className="font-mincho text-2xl text-ai dark:text-ai-glow">
									{card.reading}
								</div>
							)}
							{!reverse && (
								<span className="font-bengali text-xs text-ink-muted dark:text-night-ink-muted">
									{T("tapToRevealMeaning")}
								</span>
							)}
							{reverse && (
								<span className="font-bengali text-[11px] bg-ai-soft dark:bg-night-line text-ai dark:text-ai-glow rounded-full px-2.5 py-0.5">
									{pickLang(cat, lang)}
								</span>
							)}
						</div>
	);
	const meaningSide = (
						<div className="min-h-[260px] flex flex-col items-center justify-center gap-3 px-3 py-5">
							{!isVocab && !reverse && (
								<div className="font-mincho text-3xl sm:text-4xl text-ai dark:text-ai-glow text-center">
									{card.reading}
								</div>
							)}
							{isVocab && !reverse && card.romaji && (
								<div className="font-mono text-sm text-ink-muted dark:text-night-ink-muted">
									{card.romaji}
								</div>
							)}
							{showMeaning ? (
								<div
									className={`font-bengali text-ink dark:text-night-ink text-center ${
										!isVocab
											? "text-2xl sm:text-3xl"
											: "text-xl sm:text-2xl"
									}`}
								>
									{meaningText(card)}
								</div>
							) : (
								<div className="font-bengali text-sm text-ink-muted dark:text-night-ink-muted text-center">
									{T("meaningHidden")}
								</div>
							)}
							{!isVocab &&
								!reverse &&
								((card.onyomi && card.onyomi.length > 0) ||
									(card.kunyomi &&
										card.kunyomi.length > 0)) && (
									<div className="w-full max-w-sm mt-1 pt-3 border-t border-ai-line dark:border-night-line space-y-2">
										{card.kunyomi &&
											card.kunyomi.length > 0 && (
												<div className="flex items-start gap-2">
													<span className="shrink-0 font-bengali text-[10px] font-bold text-ai dark:text-ai-glow bg-ai-soft dark:bg-night-line rounded px-1.5 py-0.5 mt-0.5">
														{T("kunyomi")}
													</span>
													<div className="flex-1 text-left">
														{card.kunyomi.map(
															(r, i) => (
																<div
																	key={i}
																	className="font-mincho text-md text-ink dark:text-night-ink"
																>
																	{r.reading}
																	<span className="font-bengali text-md text-ink-muted dark:text-night-ink-muted ml-2">
																		（{" "}
																		<Furigana
																			text={r.word}
																			reading={r.wordReading}
																			show={settings.showFurigana}
																			level={level}
																			className="font-mincho"
																		/>
																		{!settings.showFurigana && (
																			<>
																				{" "}
																				.{" "}
																				{r.wordReading}
																			</>
																		)}{" "}
																		.{" "}
																		{r.meaningBn}{" "}
																		）
																	</span>
																</div>
															),
														)}
													</div>
												</div>
											)}
										{card.onyomi &&
											card.onyomi.length > 0 && (
												<div className="flex items-start gap-2">
													<span className="shrink-0 font-bengali text-[10px] font-bold text-ai dark:text-ai-glow bg-ai-soft dark:bg-night-line rounded px-1.5 py-0.5 mt-0.5">
														{T("onyomi")}
													</span>
													<div className="flex-1 text-left">
														{card.onyomi.map(
															(r, i) => (
																<div
																	key={i}
																	className="font-mincho text-md text-ink dark:text-night-ink"
																>
																	{r.reading}
																	<span className="font-bengali text-md text-ink-muted dark:text-night-ink-muted ml-2">
																		（{" "}
																		<Furigana
																			text={r.word}
																			reading={r.wordReading}
																			show={settings.showFurigana}
																			level={level}
																			className="font-mincho"
																		/>
																		{!settings.showFurigana && (
																			<>
																				{" "}
																				.{" "}
																				{r.wordReading}
																			</>
																		)}{" "}
																		.{" "}
																		{r.meaningBn}{" "}
																		）
																	</span>
																</div>
															),
														)}
													</div>
												</div>
											)}
									</div>
								)}
							{reverse ? (
								<span className="font-bengali text-xs text-ink-muted dark:text-night-ink-muted">
									{T("tapToRevealWord")}
								</span>
							) : (
								<span className="font-bengali text-[11px] bg-ai-soft dark:bg-night-line text-ai dark:text-ai-glow rounded-full px-2.5 py-0.5">
									{pickLang(cat, lang)}
								</span>
							)}
						</div>
	);

	return (
		<div className="max-w-lg mx-auto">
			{filterRow}

			<div className="flex items-center justify-between text-[11px] font-mono text-ink-muted dark:text-night-ink-muted mb-1.5">
				<span>
					{index + 1} / {deck.length}
				</span>
				<span
					className={
						isLearned
							? "text-take dark:text-take-glow font-semibold font-bengali"
							: "font-bengali"
					}
				>
					{isLearned
						? `✓ ${T("alreadyLearned")}`
						: pickLang(cat, lang)}
				</span>
			</div>
			<div className="w-full h-1 bg-ai-soft dark:bg-night-line rounded-full mb-4 overflow-hidden">
				<div
					className="h-full bg-shu transition-all"
					style={{ width: `${((index + 1) / deck.length) * 100}%` }}
				/>
			</div>
			<div className="my-4 flex gap-6 items-center justify-center mt-6">
				<button
					onClick={goPrev}
					aria-label={T("prevCard")}
					title={T("prevCard")}
					className="w-10 h-10 flex items-center justify-center rounded-full border border-ai-line dark:border-night-line text-ink dark:text-night-ink hover:border-shu hover:text-shu hover:bg-shu-soft dark:hover:border-shu-glow dark:hover:text-shu-glow dark:hover:bg-night-line active:scale-[0.96] transition-all shadow-sm"
				>
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2.25"
						strokeLinecap="round"
						strokeLinejoin="round"
						className="w-6 h-6"
						aria-hidden="true"
					>
						<polyline points="15 18 9 12 15 6" />
					</svg>
				</button>
				<div className="flex items-center justify-center gap-5 text-gray-300">
					{[
						"w-1 h-1",
						"w-2 h-2",
						"w-3 h-3",
						"w-2 h-2",
						"w-1 h-1",
					].map((size, i) => (
						<svg
							key={i}
							className={size}
							viewBox="0 0 2 2"
							fill="currentColor"
						>
							<circle cx="1" cy="1" r="1" />
						</svg>
					))}
				</div>
				<button
					onClick={goNext}
					aria-label={T("nextCard")}
					title={T("nextCard")}
					className="w-10 h-10 flex items-center justify-center rounded-full border border-ai-line dark:border-night-line text-ink dark:text-night-ink hover:border-shu hover:text-shu hover:bg-shu-soft dark:hover:border-shu-glow dark:hover:text-shu-glow dark:hover:bg-night-line active:scale-[0.96] transition-all shadow-sm"
				>
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2.25"
						strokeLinecap="round"
						strokeLinejoin="round"
						className="w-6 h-6"
						aria-hidden="true"
					>
						<polyline points="9 18 15 12 9 6" />
					</svg>
				</button>
			</div>
			<div className="relative">
				<button
					onClick={() => toggleFavorite(card.id)}
					aria-label={
						favorites[card.id]
							? T("markAsUnstarred")
							: T("markAsStarred")
					}
					title={
						favorites[card.id]
							? T("markAsUnstarred")
							: T("markAsStarred")
					}
					className={`absolute top-2.5 right-2.5 z-10 w-11 h-11 flex items-center justify-center rounded-full ${
						favorites[card.id]
							? "text-shu dark:text-shu-glow bg-shu-soft dark:bg-shu/10"
							: "text-ink-muted/50 dark:text-night-ink-muted/50 hover:text-shu dark:hover:text-shu-glow hover:bg-shu-soft dark:hover:bg-shu/10"
					}`}
				>
					<svg
						viewBox="0 0 24 24"
						className="w-5 h-5"
						fill={favorites[card.id] ? "currentColor" : "none"}
						stroke="currentColor"
						strokeWidth="1.6"
					>
						<path
							d="M12 3.5l2.6 5.6 6.1.6-4.6 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6-4.6-4.1 6.1-.6L12 3.5z"
							strokeLinejoin="round"
						/>
					</svg>
				</button>
				<FlipCard
					flipped={flipped}
					onToggle={() => setFlipped((f) => !f)}
					cardKey={card.id}
					front={reverse ? meaningSide : wordSide}
					back={reverse ? wordSide : meaningSide}
				/>
			</div>

			<div className="grid grid-cols-2 gap-5 mt-4">
				<button
					onClick={() => mark(false)}
					className="flex items-center justify-center font-bengali text-md font-semibold border border-red-600 dark:border-red-400 text-red-600 dark:text-red-400 rounded-full py-2 shadow-sm hover:opacity-90 active:scale-[0.98] transition-all"
				>
					{T("reviewAgain")}
				</button>
				<button
					onClick={() => mark(true)}
					className="flex items-center justify-center font-bengali text-md font-semibold border border-take dark:border-take text-take dark:text-take-glow rounded-full py-2 shadow-sm hover:opacity-90 active:scale-[0.98] transition-all"
				>
					{T("markLearned")}
				</button>
			</div>

			{/* <div className="flex gap-6 items-center justify-center mt-8">
				<button
					onClick={goPrev}
					aria-label={T("prevCard")}
					title={T("prevCard")}
					className="w-14 h-14 flex items-center justify-center rounded-full border border-ai-line dark:border-night-line text-ink dark:text-night-ink hover:border-shu hover:text-shu hover:bg-shu-soft dark:hover:border-shu-glow dark:hover:text-shu-glow dark:hover:bg-night-line active:scale-[0.96] transition-all shadow-sm"
				>
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2.25"
						strokeLinecap="round"
						strokeLinejoin="round"
						className="w-6 h-6"
						aria-hidden="true"
					>
						<polyline points="15 18 9 12 15 6" />
					</svg>
				</button>
				<button
					onClick={goNext}
					aria-label={T("nextCard")}
					title={T("nextCard")}
					className="w-14 h-14 flex items-center justify-center rounded-full border border-ai-line dark:border-night-line text-ink dark:text-night-ink hover:border-shu hover:text-shu hover:bg-shu-soft dark:hover:border-shu-glow dark:hover:text-shu-glow dark:hover:bg-night-line active:scale-[0.96] transition-all shadow-sm"
				>
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2.25"
						strokeLinecap="round"
						strokeLinejoin="round"
						className="w-6 h-6"
						aria-hidden="true"
					>
						<polyline points="9 18 15 12 9 6" />
					</svg>
				</button>
			</div> */}

			<p className="text-center font-mono text-[10px] text-ink-muted/60 dark:text-night-ink-muted/60 mt-4">
				{T("studyHotkeys")}
			</p>
		</div>
	);
}
