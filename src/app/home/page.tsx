'use client';

import { useState } from 'react';
import { CompanionWidget } from '@/components/companion/CompanionWidget';
import { RoutinesToday } from '@/components/routines/RoutinesToday';
import { ActiveGoalStep } from '@/components/goals/ActiveGoalStep';
import { GoalCheckinCard, ParentProposalCard, RestingGoalCard, WaitingProposalCard } from '@/components/goals/GoalFollowUpCards';
import { FamilyChallengesSection } from '@/components/challenges/FamilyChallengesSection';
import { isSupabase } from '@/lib/adapters';
import { needsChildCheckin } from '@/lib/goals/goalFollowUp';
import { SparkBadge } from '@/components/ui/SparkBadge';
import { CheckinPromptCard } from '@/components/emotional/CheckinPromptCard';
import { motion, AnimatePresence } from 'framer-motion';
import dynamic from 'next/dynamic';
import { ChildAvatar } from '@/components/ui/ChildAvatar';
import { Button } from '@/components/ui/Button';
import Link from 'next/link';
import {
  Gift,
  Award,
  BookOpen,
  MessageSquare,
  Sparkles,
  Compass,
  Plus,
  Heart,
  Settings,
  Home,
  CheckCircle2,
  LogOut,
  Palette,
  HelpCircle,
} from 'lucide-react';

const CustomizationModal = dynamic(
  () => import('@/components/companion/CustomizationModal').then((mod) => mod.CustomizationModal),
  { ssr: false }
);

const CompanionChatModal = dynamic(
  () => import('@/components/companion/CompanionChatModal').then((mod) => mod.CompanionChatModal),
  { ssr: false }
);

const CalmModeModal = dynamic(
  () => import('@/components/emotional/CalmModeModal').then((mod) => mod.CalmModeModal),
  { ssr: false }
);

const SparkCelebrationOverlay = dynamic(
  () => import('@/components/ui/SparkCelebrationOverlay').then((mod) => mod.SparkCelebrationOverlay),
  { ssr: false }
);

const BadgeCelebrationOverlay = dynamic(
  () => import('@/components/ui/BadgeCelebrationOverlay').then((mod) => mod.BadgeCelebrationOverlay),
  { ssr: false }
);

const ChildFeedbackModal = dynamic(
  () => import('@/components/feedback/ChildFeedbackModal').then((mod) => mod.ChildFeedbackModal),
  { ssr: false }
);

const StoryReaderModal = dynamic(
  () => import('@/components/companion/StoryReaderModal').then((mod) => mod.StoryReaderModal),
  { ssr: false }
);

const GoalProposalModal = dynamic(
  () => import('@/components/goals/GoalProposalModal').then((mod) => mod.GoalProposalModal),
  { ssr: false }
);

import { generateMicroStory, type MicroStory } from '@/lib/stories/StoryGenerator';
import { cn } from '@/lib/utils';
import { useHomeState } from '@/hooks/useHomeState';
import type { Reward } from '@/types';
import { WORLD_THEMES } from '@/components/worlds/worldThemes';
import { WorldAmbientVisuals } from '@/components/worlds/WorldAmbientVisuals';
import { WorldAtmosphere } from '@/components/worlds/WorldAtmosphere';
import { SeasonalAtmosphere } from '@/components/seasonal/SeasonalAtmosphere';
import { SeasonalGiftOverlay } from '@/components/seasonal/SeasonalGiftOverlay';
import { useSeasonalGift } from '@/hooks/useSeasonalGift';
import { useCompanion } from '@/lib/companion/CompanionProvider';
import { isChristmasSeason, getOwnedSeasonalAchievements } from '@/lib/seasonal/seasonalEvents';


const ENERGY_OPTIONS = [
  { value: 1, emoji: '😴', label: 'Muy bajo' },
  { value: 2, emoji: '😌', label: 'Bajo' },
  { value: 3, emoji: '🙂', label: 'Normal' },
  { value: 4, emoji: '😊', label: 'Alto' },
  { value: 5, emoji: '⚡', label: 'Muy alto' },
];

const VALENCE_OPTIONS = [
  { value: 1, emoji: '😢', label: 'Muy mal' },
  { value: 2, emoji: '😕', label: 'Mal' },
  { value: 3, emoji: '😐', label: 'Regular' },
  { value: 4, emoji: '😊', label: 'Bien' },
  { value: 5, emoji: '😄', label: 'Muy bien' },
];

function getCooldownStatus(reward: Reward, lastRedeemStr?: string): { isLocked: boolean; text?: string } {
  if (!reward.cooldown_hours || !lastRedeemStr) {
    return { isLocked: false };
  }

  const lastRedeem = new Date(lastRedeemStr);
  const cooldownMs = reward.cooldown_hours * 60 * 60 * 1000;
  const elapsedMs = Date.now() - lastRedeem.getTime();
  const remainingMs = cooldownMs - elapsedMs;

  if (remainingMs <= 0) {
    return { isLocked: false };
  }

  const remainingMinutesTotal = Math.ceil(remainingMs / (1000 * 60));
  const days = Math.floor(remainingMinutesTotal / (24 * 60));
  const hours = Math.floor((remainingMinutesTotal % (24 * 60)) / 60);
  const mins = remainingMinutesTotal % 60;

  let text = '';
  if (days > 0) {
    text = `Espera ${days}d ${hours}h`;
  } else if (hours > 0) {
    text = `Espera ${hours}h`;
  } else {
    text = `Espera ${mins}m`;
  }

  return { isLocked: true, text };
}

function getWorldPhase(score: number): { phase: 'seed' | 'sprout' | 'bloom'; label: string; icon: string } {
  if (score >= 100) return { phase: 'bloom', label: 'Flor', icon: '✿' };
  if (score >= 31) return { phase: 'sprout', label: 'Brote', icon: '✣' };
  return { phase: 'seed', label: 'Semilla', icon: '○' };
}

function getWorldProgress(score: number): { percent: number; nextLabel: string } {
  if (score >= 100) {
    return { percent: 100, nextLabel: 'en flor' };
  }
  if (score >= 31) {
    const percent = Math.round(((score - 31) / 69) * 100);
    return { percent, nextLabel: 'hasta la flor' };
  }
  const percent = Math.round((score / 30) * 100);
  return { percent, nextLabel: 'hasta el brote' };
}



export default function HomePage() {
  const {
    router,
    session,
    authLoading,
    signOut,
    profile,
    display,
    getDialogue,
    isVisible,
    memories,
    interact,
    scores,
    badges,
    sparkBalance,
    recentCheckins,
    dialogue,
    setDialogue,
    activeTab,
    setActiveTab,
    selectedWorld,
    setSelectedWorld,
    showRewards,
    setShowRewards,
    showCustomization,
    setShowCustomization,
    showMemoriesModal,
    setShowMemoriesModal,
    showChatModal,
    setShowChatModal,
    showWorldsModal,
    setShowWorldsModal,
    showCalmModal,
    setShowCalmModal,
    silentMode,
    toggleSilentMode,
    seasonalDecor,
    toggleSeasonalDecor,
    allRoutinesDone,
    checkRoutinesStatus,
    activeGoals,
    proposedGoals,
    awaitingGoals,
    restingGoals,
    activeGoal,
    nextTask,
    fetchActiveGoal,
    currentCelebration,
    setCurrentCelebration,
    currentBadgeCelebration,
    setCurrentBadgeCelebration,
    isProposingGoal,
    setIsProposingGoal,
    goalPropTitle,
    setGoalPropTitle,
    goalPropWhy,
    setGoalPropWhy,
    goalPropSteps,
    setGoalPropStepValue,
    addGoalPropStep,
    removeGoalPropStep,
    setTargetStepCount,
    goalPropSubmitting,
    goalPropError,
    isGeneratingAIDecompose,
    handleAIDecomposeInModal,
    handleProposeGoalSubmit,
    startFromTemplate,
    startRevision,
    isRevisingGoal,
    childGoalSparkLimit,
    draftTotalSparks,
    handleCompanionTap,
    checkinStep,
    setCheckinStep,
    setCheckinEnergy,
    setCheckinValence,
    setCheckinWord,
    checkinCustomWord,
    setCheckinCustomWord,
    checkinNote,
    setCheckinNote,
    checkinDialogue,
    setCheckinDialogue,
    checkinSuggestedWords,
    isCooldown,
    submitCheckin,
    handleCheckinSubmit,
    redeemingId,
    rewards,
    lastRedemptions,
    rewardRequests,
    isPending,
    toastMessage,
    isRequesting,
    setIsRequesting,
    requestTitle,
    setRequestTitle,
    requestEmoji,
    setRequestEmoji,
    requestSuggestedCost,
    setRequestSuggestedCost,
    requestError,
    setRequestError,
    requestSubmitting,
    handleCreateRewardRequest,
    activeWorldScore,
    activeWorldPhase,
    hasCompletedGoalToday,
    showCheckinPrompt,
    greeting,
    handleRedeem,
  } = useHomeState();

  const [showFeedbackModal, setShowFeedbackModal] = useState(false);

  // Temporada navideña: decoración opcional + regalo de agradecimiento (una sola vez)
  const { updateCompanionCustomization } = useCompanion();
  const { deliveredGift, dismissGift } = useSeasonalGift();
  const inChristmasSeason = isChristmasSeason();
  const showSeasonalDecor = inChristmasSeason && seasonalDecor;
  const seasonalAchievements = getOwnedSeasonalAchievements(profile?.unlocked_accessories);
  const [showStoryModal, setShowStoryModal] = useState(false);
  const [activeStory, setActiveStory] = useState<MicroStory | null>(null);

  const [isDyslexicFont, setIsDyslexicFont] = useState(() =>
    typeof document !== 'undefined' && document.body.getAttribute('data-font') === 'dyslexic'
  );

  const toggleDyslexicFont = () => {
    const next = !isDyslexicFont;
    setIsDyslexicFont(next);
    if (typeof window !== 'undefined') {
      if (next) {
        document.body.setAttribute('data-font', 'dyslexic');
        localStorage.setItem('mira_font', 'dyslexic');
      } else {
        document.body.removeAttribute('data-font');
        localStorage.setItem('mira_font', 'standard');
      }
    }
  };

  const handleOpenStory = () => {
    const story = generateMicroStory({
      childName: profile?.display_name || '',
      companionName: display?.name || 'Lumi',
      worldName: selectedWorld.name,
      recentEmotion: recentCheckins[0]?.emotion_word || 'tranquilo',
      valueDimensionLabel: 'Constancia',
    });
    setActiveStory(story);
    setShowStoryModal(true);
  };

  if (authLoading) return (
    <div className="flex items-center justify-center min-h-dvh">
      <div className="w-6 h-6 border-2 border-stone-200 border-t-bloom-400 rounded-full animate-spin" />
    </div>
  );

  if (!session) return null;

  return (
    <div className="min-h-dvh bg-stone-50 text-stone-850 transition-colors duration-700 flex flex-col relative overflow-x-hidden pb-20">
      {/* World Ambient Atmosphere & Floating Accents */}
      <WorldAtmosphere worldId={selectedWorld.id} silentMode={silentMode} />
      {showSeasonalDecor && <SeasonalAtmosphere silentMode={silentMode} />}

      {/* Header */}
      <header className="px-5 pt-8 pb-4 flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <ChildAvatar
            baseEmoji={profile?.avatar_base_emoji}
            accessory={profile?.avatar_accessory}
            size="md"
            className="shadow-sm cursor-pointer hover:scale-105 active:scale-95 transition-all"
            onClick={() => setShowCustomization(true)}
          />
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <p className="text-xs text-stone-500 font-semibold uppercase tracking-widest font-body leading-none">
                {greeting}
              </p>

              <button
                onClick={async () => {
                  if (confirm('¿Quieres cerrar sesión?')) {
                    await signOut();
                    router.replace('/login');
                  }
                }}
                className="text-[10px] text-stone-500 hover:text-stone-700 bg-stone-100/90 hover:bg-stone-200/80 px-2.5 py-0.5 rounded-full transition-all cursor-pointer font-medium leading-none shadow-xs"
              >
                Salir
              </button>
            </div>
            <h1 className="font-display text-2xl text-stone-900 font-bold mt-1 flex items-center gap-1.5 leading-none">
              {profile?.display_name}
            </h1>
            {showSeasonalDecor && (
              <p className="text-[11px] text-sky-700 font-semibold mt-1 leading-none whitespace-nowrap">
                ❄ Felices fiestas
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 justify-end">
          <button
            onClick={() => setShowRewards(true)}
            className="text-xs font-bold px-3 py-1.5 rounded-full bg-white/90 backdrop-blur-md border border-stone-200/80 hover:border-amber-300 text-stone-700 hover:bg-white shadow-soft transition-all hover:scale-[1.02] active:scale-95 cursor-pointer flex items-center gap-1.5"
            title="Premios"
          >
            <Gift className="w-3.5 h-3.5 text-amber-600" />
            <span>Canjear</span>
          </button>
          <SparkBadge count={sparkBalance} size="md" />
        </div>
      </header>

      {/* Main View Port */}
      <main className="flex-1 px-4 max-w-lg mx-auto w-full flex flex-col z-10 justify-center">
        
        <AnimatePresence mode="wait">
          
          {/* TAB 1: HOGAR / SAFE SPACE */}
          {activeTab === 'hogar' && (
            <motion.div
              key="hogar"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col items-center justify-between flex-1 py-4"
            >
              {/* Checkin prompt if morning */}
              {showCheckinPrompt && (
                <div className="w-full mb-4">
                  <CheckinPromptCard
                    onComplete={() => {
                      if (display) setDialogue(getDialogue('checkin_response'));
                    }}
                  />
                </div>
              )}

              {/* World indicator (button to change world) */}
              {/* World indicator (button to change world) */}
              <button
                onClick={() => setShowWorldsModal(true)}
                className={`px-4 py-2 rounded-full border text-xs font-bold shadow-soft backdrop-blur-sm ${selectedWorld.accentBg} ${selectedWorld.textColor} flex items-center gap-2 mb-2 hover:scale-[1.03] active:scale-95 transition-all cursor-pointer`}
              >
                <span>{selectedWorld.emoji}</span>
                <span>Mundo: {selectedWorld.name} ({activeWorldPhase.label} {activeWorldPhase.icon}) ▾</span>
              </button>

              {/* World Progress Bar */}
              {(() => {
                const { percent, nextLabel } = getWorldProgress(activeWorldScore);
                return (
                  <div className="w-full max-w-xs px-4 py-2.5 bg-white/85 backdrop-blur-sm rounded-2xl border border-stone-200/80 mb-2 flex flex-col gap-1.5 shadow-soft">
                    <div className="flex justify-between text-[10px] font-bold text-stone-600 uppercase tracking-wider">
                      <span>Tu mundo</span>
                      <span className="text-stone-800 font-extrabold">{percent}% {nextLabel}</span>
                    </div>
                    <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all duration-1000"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })()}

              {/* All Done / Todo Listo Message */}
              {!showCheckinPrompt && allRoutinesDone && hasCompletedGoalToday && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="w-full max-w-xs px-5 py-4 bg-emerald-50/90 border border-emerald-200 rounded-[28px] text-center shadow-soft mb-2"
                >
                  <p className="text-xl mb-1">🌟</p>
                  <h4 className="font-display text-xs font-bold text-emerald-900">Ya has hecho todo lo de hoy</h4>
                  <p className="text-[10px] text-emerald-800 font-body mt-1 leading-relaxed">
                    Ahora puedes descansar, mirar tu mundo o hablar con {display?.name}.
                  </p>
                </motion.div>
              )}

              {/* Ambient visual state description */}
              <p className="text-stone-600 text-center text-xs italic font-body max-w-xs mb-2 leading-relaxed">
                {activeWorldPhase.phase === 'seed' && 'Tu mundo está tranquilo. Hay una semilla esperando.'}
                {activeWorldPhase.phase === 'sprout' && 'Empiezan a salir brotes por los rincones.'}
                {activeWorldPhase.phase === 'bloom' && 'Tu mundo está lleno de flores.'}
              </p>

              {/* Viewport container representing the magical terrarium/world */}
              <div className="relative w-full max-w-[280px] aspect-square flex items-center justify-center my-4 rounded-[40px] border border-stone-200/80 bg-white/70 backdrop-blur-md shadow-card transition-all duration-700">
                {/* Background wrapper (clipping landscapes inside rounded border) */}
                <div className="absolute inset-0 overflow-hidden rounded-[40px] z-0">
                  <WorldAmbientVisuals worldId={selectedWorld.id} phase={activeWorldPhase.phase} silentMode={silentMode} />
                </div>

                {/* Companion widget (Foreground, allows overflow pop-out) */}
                {isVisible && display && (
                  <div className="z-10 scale-[1.08] relative">
                    <CompanionWidget
                      display={display}
                      dialogue={dialogue}
                      size="lg"
                      onTap={handleCompanionTap}
                      worldId={selectedWorld.id}
                      silentMode={silentMode}
                    />
                  </div>
                )}
              </div>

              {/* Actions row */}
              <div className="flex flex-wrap items-center justify-center gap-2 mt-6">
                <button
                  onClick={() => setShowMemoriesModal(true)}
                  className="text-xs font-bold px-3.5 py-2 rounded-full bg-white/95 backdrop-blur-md border border-stone-200 hover:border-amber-300 text-stone-700 hover:bg-white shadow-soft transition-all hover:scale-[1.03] active:scale-95 cursor-pointer flex items-center gap-1.5"
                >
                  <Award className="w-3.5 h-3.5 text-stone-600" />
                  <span>Recuerdos</span>
                </button>
                <button
                  onClick={handleOpenStory}
                  className="text-xs font-bold px-3.5 py-2 rounded-full bg-amber-50 backdrop-blur-md border border-amber-300 text-amber-900 hover:bg-amber-100 shadow-soft transition-all hover:scale-[1.03] active:scale-95 cursor-pointer flex items-center gap-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5 text-amber-700" />
                  <span>Cuento con {display?.name ?? 'Lumi'}</span>
                </button>
                <button
                  onClick={() => setShowChatModal(true)}
                  className="text-xs font-bold px-4 py-2 rounded-full bg-bloom-50 backdrop-blur-md hover:bg-bloom-100 border border-bloom-300 text-bloom-850 shadow-soft transition-all hover:scale-[1.03] active:scale-95 cursor-pointer flex items-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-bloom-700" />
                  <span>Hablar con {display?.name ?? 'Lumi'}</span>
                </button>
              </div>
            </motion.div>
          )}

          {/* TAB 2: RUTINAS */}
          {activeTab === 'routines' && (
            <motion.div
              key="routines"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col gap-4 py-4 w-full"
            >
              <div className="text-center mb-1">
                <h2 className="text-xl font-display text-stone-850">Mis rutinas</h2>
                <p className="text-xs text-stone-400 font-body mt-1">
                  Lo que haces cada día, paso a paso
                </p>
              </div>

              {/* Today's routines */}
              <RoutinesToday
                onComplete={(routine, sparks) => {
                  checkRoutinesStatus();
                  if (display) setDialogue(getDialogue('routine_complete'));
                  if (sparks && sparks > 0) {
                    setCurrentCelebration({
                      id: Math.random().toString(),
                      delta: sparks,
                      note: `¡Completaste la rutina: ${routine.title}! ✨`
                    });
                  }
                }}
              />
            </motion.div>
          )}

          {/* TAB 3: OBJETIVO (AVENTURAS) */}
          {activeTab === 'goals' && (
            <motion.div
              key="goals"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col gap-4 py-4 w-full"
            >
              <div className="flex items-center justify-between mb-1">
                <div className="text-left">
                  <h2 className="text-xl font-display text-stone-850">Mis objetivos</h2>
                  <p className="text-xs text-stone-400 font-body mt-0.5">
                    Cosas que quieres conseguir, poco a poco
                  </p>
                </div>
                <button
                  onClick={() => setIsProposingGoal(true)}
                  className="text-xs font-bold px-3.5 py-2 rounded-full bg-amber-500/15 backdrop-blur-md text-amber-950 border border-amber-300/90 hover:bg-amber-500/25 shadow-soft transition-all hover:scale-[1.03] active:scale-95 cursor-pointer whitespace-nowrap flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  <span>Algo nuevo</span>
                </button>
              </div>

              <FamilyChallengesSection
                onContributed={(result, message) => {
                  if (display) setDialogue({ text: message, durationMs: 6000 });
                  // En producción la celebración llega por tiempo real desde spark_ledger.
                  if (!isSupabase() && result.sparks_earned > 0) {
                    setCurrentCelebration({
                      id: Math.random().toString(),
                      delta: result.sparks_earned,
                      note: result.completed ? '¡Reto en familia conseguido!' : 'Aportación al reto en familia',
                    });
                  }
                }}
              />

              {(awaitingGoals.length > 0 || proposedGoals.length > 0) && (
                <div className="flex flex-col gap-3 w-full mb-1">
                  {awaitingGoals.map(g => (
                    <ParentProposalCard
                      key={g.id}
                      goal={g}
                      onAccepted={() => {
                        fetchActiveGoal();
                        if (display) setDialogue({ text: `¡Vamos allá con «${g.title}»!`, durationMs: 5000 });
                      }}
                      onChange={startRevision}
                      onDeclined={() => {
                        fetchActiveGoal();
                        if (display) setDialogue({ text: 'Vale, lo dejamos. Siempre puedes proponer otra cosa.', durationMs: 5000 });
                      }}
                    />
                  ))}
                  {proposedGoals.map(p => <WaitingProposalCard key={p.id} goal={p} />)}
                </div>
              )}

              {activeGoals.length > 0 ? (
                <div className="flex flex-col gap-4 w-full">
                  {activeGoals.map(g => (
                    <div key={g.id} className="flex flex-col gap-3">
                    {needsChildCheckin(g) && (
                      <GoalCheckinCard
                        goal={g}
                        onDone={(lumiSays) => {
                          fetchActiveGoal();
                          if (display) setDialogue({ text: lumiSays, durationMs: 6000 });
                        }}
                      />
                    )}
                    <ActiveGoalStep
                      goal={g}
                      onComplete={(task, sparks) => {
                        fetchActiveGoal();
                        if (display) setDialogue(getDialogue('goal_step_complete'));
                        if (sparks && sparks > 0) {
                          setCurrentCelebration({
                            id: Math.random().toString(),
                            delta: sparks,
                            note: `${task.title} ✓`
                          });
                        }
                      }}
                    />
                    </div>
                  ))}
                  {restingGoals.map(g => (
                    <RestingGoalCard key={g.id} goal={g} onResumed={fetchActiveGoal} />
                  ))}
                </div>
              ) : restingGoals.length > 0 ? (
                <div className="flex flex-col gap-3 w-full">
                  {restingGoals.map(g => (
                    <RestingGoalCard key={g.id} goal={g} onResumed={fetchActiveGoal} />
                  ))}
                </div>
              ) : proposedGoals.length === 0 && awaitingGoals.length === 0 ? (
                <div className="bg-white rounded-3xl p-6 border border-stone-150 shadow-soft text-center flex flex-col items-center gap-4 max-w-sm mx-auto w-full mt-2">
                  <div className="p-3.5 bg-amber-50 text-amber-600 rounded-2xl border border-amber-100/80">
                    <Compass className="w-8 h-8 stroke-[1.75]" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <h3 className="font-display font-semibold text-stone-700 text-base">¿Hay algo que te apetezca conseguir?</h3>
                    <p className="text-xs text-stone-450 font-body leading-relaxed">
                      Cuéntalo y lo partimos en pasos pequeños. Si es corto, puedes empezar sin esperar a nadie.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsProposingGoal(true);
                    }}
                    className="w-full text-xs font-bold py-2.5 rounded-2xl bg-bloom-50 text-bloom-600 border border-bloom-100 hover:bg-bloom-100 transition-colors shadow-soft flex items-center justify-center gap-1.5 cursor-pointer font-body"
                  >
                    <Plus className="w-4 h-4 text-bloom-600" /> Empezar algo nuevo
                  </button>
                </div>
              ) : null}
            </motion.div>
          )}

          {/* TAB 4: CÓMO ESTOY (CHECK-IN) */}
          {activeTab === 'checkin' && (
            <motion.div
              key="checkin"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col gap-4 py-4 w-full"
            >
              <div className="text-center mb-1">
                <h2 className="text-xl font-display text-stone-850">¿Cómo estoy?</h2>
                <p className="text-xs text-stone-400 font-body mt-1">
                  Cuéntale a {display?.name ?? 'Lumi'} cómo te sientes
                </p>
              </div>

              {/* Rincón de Calma Access */}
              <div className="p-3.5 bg-gradient-to-r from-teal-500/10 to-emerald-500/10 border border-teal-200/80 rounded-3xl flex items-center justify-between shadow-soft my-1">
                <div className="flex items-center gap-3 text-left">
                  <div className="p-2 rounded-2xl bg-teal-100/80 text-teal-700 border border-teal-200/60">
                    <Heart className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-teal-900 font-display">Rincón de Calma</h3>
                    <p className="text-[11px] text-teal-700/80 font-body">Respirar despacio para calmarte</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowCalmModal(true)}
                  className="px-4 py-2 rounded-full bg-teal-600/90 backdrop-blur-md hover:bg-teal-500 text-white text-xs font-bold shadow-soft transition-all hover:scale-[1.03] active:scale-95 cursor-pointer whitespace-nowrap"
                >
                  Respira
                </button>
              </div>

              {/* Cooldown Warning */}
              {checkinStep !== 'done' && isCooldown && (
                <div className="p-4 bg-amber-50 border border-amber-100 rounded-3xl flex items-start gap-2.5 text-xs text-amber-800 font-medium leading-relaxed animate-fade-in shadow-soft">
                  <span className="text-sm">✨</span>
                  <p>
                    Puedes contar cómo estás siempre que quieras. Las Sparks ✦ se ganan una vez cada 8 horas.
                  </p>
                </div>
              )}

              {/* Progress bar */}
              {checkinStep !== 'done' && (
                <div className="w-full h-1.5 bg-stone-200 rounded-full overflow-hidden mb-2">
                  <div
                    className="h-full bg-lavender-400 rounded-full transition-all duration-500"
                    style={{ width: `${(['energy', 'valence', 'word', 'note', 'done'].indexOf(checkinStep) / 4) * 100}%` }}
                  />
                </div>
              )}

              {/* Companion Widget (inside check-in) */}
              {display && checkinStep !== 'done' && (
                <div className="flex justify-center my-4 animate-fade-in">
                  <CompanionWidget
                    display={display}
                    dialogue={checkinStep === 'energy' ? checkinDialogue : undefined}
                    size="md"
                    worldId={selectedWorld.id}
                    silentMode={silentMode}
                  />
                </div>
              )}

              {/* Steps container with page transitions */}
              <div className="relative w-full min-h-[220px]">
                <AnimatePresence mode="wait">
                  {/* Step 1: Energy */}
                  {checkinStep === 'energy' && (
                    <motion.div
                      key="step-energy"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.2 }}
                      className="flex flex-col gap-4 w-full"
                    >
                      <p className="font-display text-sm font-bold text-stone-500 uppercase tracking-wider text-center">
                        Paso 1 de 4: tu energía
                      </p>
                      <p className="font-display text-lg text-stone-700 text-center font-bold">
                        ¿Cuánta energía tienes ahora?
                      </p>
                      <div className="grid grid-cols-5 gap-2">
                        {ENERGY_OPTIONS.map(opt => (
                          <button
                            key={opt.value}
                            onClick={() => {
                              setCheckinEnergy(opt.value);
                              setCheckinStep('valence');
                              if (display) {
                                if (opt.value <= 2) {
                                  setCheckinDialogue({
                                    text: `Vale, hoy hay pocas pilas. 🔋 ¿Y cómo te sientes por dentro?`,
                                    durationMs: 5000,
                                    animationCue: 'breathe'
                                  });
                                } else {
                                  setCheckinDialogue({
                                    text: `¡Cuánta energía! ⚡ ¿Y cómo te sientes por dentro?`,
                                    durationMs: 5000,
                                    animationCue: 'bounce'
                                  });
                                }
                              }
                            }}
                            className={cn(
                              'flex flex-col items-center gap-1 py-4 rounded-2xl border cursor-pointer',
                              'bg-white border-stone-200 transition-all duration-200',
                              'hover:border-lavender-300 hover:bg-lavender-50',
                              'active:scale-95'
                            )}
                            aria-label={opt.label}
                          >
                            <span className="text-xl">{opt.emoji}</span>
                            <span className="text-[9px] text-stone-400 font-body text-center">{opt.label}</span>
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {/* Step 2: Valence */}
                  {checkinStep === 'valence' && (
                    <motion.div
                      key="step-valence"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.2 }}
                      className="flex flex-col gap-4 w-full"
                    >
                      <p className="font-display text-sm font-bold text-stone-500 uppercase tracking-wider text-center">
                        Paso 2 de 4: cómo te sientes
                      </p>
                      <p className="font-display text-lg text-stone-700 text-center font-bold">
                        ¿Cómo te sientes por dentro?
                      </p>
                      <div className="grid grid-cols-5 gap-2">
                        {VALENCE_OPTIONS.map(opt => (
                          <button
                            key={opt.value}
                            onClick={() => {
                              setCheckinValence(opt.value);
                              setCheckinStep('word');
                              if (display) {
                                if (opt.value >= 4) {
                                  setCheckinDialogue({
                                    text: `Qué bien. ¿Hay alguna palabra para eso?`,
                                    durationMs: 5000,
                                    animationCue: 'jump'
                                  });
                                } else if (opt.value <= 2) {
                                  setCheckinDialogue({
                                    text: `Aquí estoy contigo. ¿Hay alguna palabra para lo que sientes?`,
                                    durationMs: 5000,
                                    animationCue: 'wiggle'
                                  });
                                } else {
                                  setCheckinDialogue({
                                    text: `Vale. ¿Hay alguna palabra para cómo estás?`,
                                    durationMs: 5000,
                                    animationCue: 'idle'
                                  });
                                }
                              }
                            }}
                            className={cn(
                              'flex flex-col items-center gap-1 py-4 rounded-2xl border cursor-pointer',
                              'bg-white border-stone-200 transition-all duration-200',
                              'hover:border-lavender-300 hover:bg-lavender-50',
                              'active:scale-95'
                            )}
                            aria-label={opt.label}
                          >
                            <span className="text-xl">{opt.emoji}</span>
                            <span className="text-[9px] text-stone-400 font-body text-center">{opt.label}</span>
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {/* Step 3: Word */}
                  {checkinStep === 'word' && (
                    <motion.div
                      key="step-word"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.2 }}
                      className="flex flex-col gap-4 w-full"
                    >
                      <p className="font-display text-sm font-bold text-stone-500 uppercase tracking-wider text-center">
                        Paso 3 de 4: una palabra
                      </p>
                      <p className="font-display text-lg text-stone-700 text-center font-bold">
                        ¿Hay una palabra que lo describa?
                      </p>
                      <div className="flex flex-wrap gap-2 justify-center max-h-[140px] overflow-y-auto py-1">
                        {checkinSuggestedWords.map(w => (
                          <button
                            key={w}
                            onClick={() => {
                              setCheckinWord(w);
                              setCheckinStep('note');
                              if (display) {
                                setCheckinDialogue({
                                  text: `«${w}». Te entiendo. ¿Quieres contarme algo más?`,
                                  durationMs: 5000,
                                  animationCue: 'idle'
                                });
                              }
                            }}
                            className={cn(
                              'px-3.5 py-1.5 rounded-full border text-xs font-semibold transition-all cursor-pointer',
                              'bg-white border-stone-200 text-stone-700 hover:scale-[1.03]',
                              'hover:bg-lavender-50 hover:border-lavender-300 hover:text-lavender-700'
                            )}
                          >
                            {w}
                          </button>
                        ))}
                      </div>

                      <div className="flex gap-2 mt-2">
                        <input
                          value={checkinCustomWord}
                          onChange={e => setCheckinCustomWord(e.target.value)}
                          placeholder="O escribe tu propia palabra..."
                          className="flex-1 px-4 py-2 rounded-2xl border border-stone-200 text-xs text-stone-750 bg-white focus:outline-none focus:ring-2 focus:ring-lavender-200"
                          onKeyDown={e => {
                            if (e.key === 'Enter' && checkinCustomWord.trim()) {
                              const w = checkinCustomWord.trim();
                              setCheckinWord(w);
                              setCheckinStep('note');
                              if (display) {
                                setCheckinDialogue({
                                  text: `«${w}». Te entiendo. ¿Quieres contarme algo más?`,
                                  durationMs: 5000,
                                  animationCue: 'idle'
                                });
                              }
                            }
                          }}
                        />
                        {checkinCustomWord.trim() && (
                          <Button variant="secondary" size="sm" onClick={() => {
                            const w = checkinCustomWord.trim();
                            setCheckinWord(w);
                            setCheckinStep('note');
                            if (display) {
                              setCheckinDialogue({
                                text: `«${w}». Te entiendo. ¿Quieres contarme algo más?`,
                                durationMs: 5000,
                                animationCue: 'idle'
                              });
                            }
                          }}>
                            OK
                          </Button>
                        )}
                      </div>

                      <button
                        onClick={() => {
                          setCheckinWord('');
                          setCheckinStep('note');
                          if (display) {
                            setCheckinDialogue({
                              text: `Vale. ¿Quieres contarme algo más?`,
                              durationMs: 5000,
                              animationCue: 'idle'
                            });
                          }
                        }}
                        className="text-xs text-stone-400 hover:text-stone-600 text-center cursor-pointer mt-1"
                      >
                        Prefiero no elegir
                      </button>
                    </motion.div>
                  )}

                  {/* Step 4: Note */}
                  {checkinStep === 'note' && (
                    <motion.div
                      key="step-note"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.2 }}
                      className="flex flex-col gap-4 w-full"
                    >
                      <p className="font-display text-sm font-bold text-stone-500 uppercase tracking-wider text-center">
                        Paso 4 de 4: una nota, si quieres
                      </p>
                      <p className="font-display text-lg text-stone-700 text-center font-bold">
                        ¿Quieres contar algo más hoy?
                      </p>
                      <textarea
                        value={checkinNote}
                        onChange={e => setCheckinNote(e.target.value)}
                        placeholder="Lo que quieras... o nada, también está bien."
                        rows={3}
                        className={cn(
                          'w-full px-4 py-2.5 rounded-2xl border border-stone-200 bg-white',
                          'text-stone-700 text-xs leading-relaxed resize-none',
                          'focus:outline-none focus:ring-2 focus:ring-lavender-200',
                          'placeholder:text-stone-300'
                        )}
                      />
                      <Button size="lg" onClick={handleCheckinSubmit} className="w-full">
                        Listo
                      </Button>
                      <button
                        onClick={handleCheckinSubmit}
                        className="text-xs text-stone-400 hover:text-stone-600 text-center cursor-pointer"
                      >
                        Guardar sin nota
                      </button>
                    </motion.div>
                  )}

                  {/* Step 5: Done */}
                  {checkinStep === 'done' && (
                    <motion.div
                      key="step-done"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.3 }}
                      className="flex flex-col items-center gap-4 text-center py-4 w-full"
                    >
                      {display && (
                        <CompanionWidget
                          display={display}
                          dialogue={checkinDialogue}
                          size="lg"
                          worldId={selectedWorld.id}
                          silentMode={silentMode}
                        />
                      )}
                      <div className="flex flex-col gap-1.5 mt-2">
                        <p className="font-display text-xl text-stone-850 font-bold">
                          ¡Gracias por contármelo!
                        </p>
                        <p className="text-stone-500 text-xs font-body max-w-xs mx-auto leading-relaxed">
                          Así sé mejor cómo estás.
                        </p>
                      </div>

                      <Button variant="secondary" size="md" className="mt-2" onClick={() => setActiveTab('hogar')}>
                        Volver al inicio
                      </Button>

                      {/* Recent check-ins */}
                      {recentCheckins.length > 1 && (
                        <div className="flex gap-1.5 flex-wrap justify-center mt-3 max-w-xs mx-auto">
                          {recentCheckins.slice(1, 4).map(c => (
                            <span
                              key={c.id}
                              className="px-2.5 py-0.5 bg-stone-50 rounded-full text-[10px] text-stone-500 border border-stone-150 font-body"
                            >
                              {c.emotion_word ?? `${c.valence}/5`}
                            </span>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}

          {/* TAB 5: AJUSTES / PERFIL */}
          {activeTab === 'profile' && (
            <motion.div
              key="profile"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col gap-4 py-4 w-full max-w-sm mx-auto"
            >
              <div className="text-center mb-1">
                <h2 className="text-xl font-display text-stone-850">Ajustes</h2>
                <p className="text-xs text-stone-400 font-body mt-1">
                  Tu perfil, tu mundo y cómo ves la app
                </p>
              </div>

              {/* Profile Card */}
              <div className="bg-white/95 rounded-3xl p-5 border border-stone-200 shadow-soft flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <ChildAvatar
                    baseEmoji={profile?.avatar_base_emoji}
                    accessory={profile?.avatar_accessory}
                    size="lg"
                  />
                  <div className="text-left">
                    <h3 className="font-display text-lg font-bold text-stone-800">{profile?.display_name}</h3>
                    <p className="text-xs text-stone-400 font-body">Tu perfil</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowCustomization(true)}
                  className="px-3.5 py-2 rounded-2xl bg-amber-500/15 text-amber-900 border border-amber-300 text-xs font-bold hover:bg-amber-500/25 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Palette className="w-3.5 h-3.5 text-amber-700" />
                  Armario
                </button>
              </div>

              {/* Settings List */}
              <div className="flex flex-col gap-2.5">
                {/* World Theme */}
                <button
                  onClick={() => setShowWorldsModal(true)}
                  className="p-4 bg-white/90 rounded-2xl border border-stone-200 flex items-center justify-between shadow-soft hover:bg-white transition-all cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{selectedWorld.emoji}</span>
                    <div>
                      <p className="text-xs font-bold text-stone-700">Tu mundo</p>
                      <p className="text-xs text-stone-500">{selectedWorld.name}</p>
                    </div>
                  </div>
                  <span className="text-xs text-stone-400 font-semibold">Cambiar ▾</span>
                </button>

                {/* Rewards Catalog */}
                <button
                  onClick={() => setShowRewards(true)}
                  className="p-4 bg-white/90 rounded-2xl border border-stone-200 flex items-center justify-between shadow-soft hover:bg-white transition-all cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-2xl bg-amber-100/80 text-amber-700 border border-amber-200/60">
                      <Gift className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-stone-700">Premios</p>
                      <p className="text-xs text-stone-500">Tienes {sparkBalance} Sparks ✦ para canjear</p>
                    </div>
                  </div>
                  <span className="text-xs text-stone-400 font-semibold">Ver premios ›</span>
                </button>

                {/* Accessibility / Dyslexia Reading Font */}
                <div className="p-4 bg-white/90 backdrop-blur-md rounded-2xl border border-stone-200/80 flex items-center justify-between shadow-soft text-left">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-2xl bg-teal-100/80 text-teal-700 border border-teal-200/60">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-stone-700">Letra más fácil de leer</p>
                      <p className="text-xs text-stone-500">Una letra pensada para la dislexia (OpenDyslexic)</p>
                    </div>
                  </div>
                  <button
                    onClick={toggleDyslexicFont}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer hover:scale-105 active:scale-95 ${
                      isDyslexicFont ? 'bg-amber-500 text-slate-950 shadow-soft' : 'bg-stone-100 text-stone-600'
                    }`}
                  >
                    {isDyslexicFont ? 'Activada ✓' : 'Normal'}
                  </button>
                </div>

                {/* Accessibility / Silent Mode (Menos Efectos) */}
                <div className="p-4 bg-white/90 backdrop-blur-md rounded-2xl border border-stone-200/80 flex items-center justify-between shadow-soft text-left">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-2xl bg-amber-100/80 text-amber-700 border border-amber-200/60">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-stone-700">Menos movimiento</p>
                      <p className="text-xs text-stone-500">Quita animaciones y efectos que pueden cansar la vista</p>
                    </div>
                  </div>
                  <button
                    onClick={toggleSilentMode}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer hover:scale-105 active:scale-95 ${
                      silentMode ? 'bg-amber-500 text-slate-950 shadow-soft' : 'bg-stone-100 text-stone-600'
                    }`}
                  >
                    {silentMode ? 'Activado ✓' : 'Desactivado'}
                  </button>
                </div>

                {/* Seasonal decoration toggle (solo en temporada) */}
                {inChristmasSeason && (
                  <div className="p-4 bg-white/90 backdrop-blur-md rounded-2xl border border-stone-200/80 flex items-center justify-between shadow-soft text-left">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-2xl bg-sky-100/80 text-sky-700 border border-sky-200/60 text-lg leading-none w-9 h-9 flex items-center justify-center">
                        ❄
                      </div>
                      <div>
                        <p className="text-xs font-bold text-stone-700">Decoración de Navidad</p>
                        <p className="text-xs text-stone-500">Nieve suave y luz de invierno</p>
                      </div>
                    </div>
                    <button
                      onClick={toggleSeasonalDecor}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer hover:scale-105 active:scale-95 ${
                        seasonalDecor ? 'bg-amber-500 text-slate-950 shadow-soft' : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {seasonalDecor ? 'Activada ✓' : 'Desactivada'}
                    </button>
                  </div>
                )}

                {/* Special achievements (recuerdos de temporada) */}
                {seasonalAchievements.length > 0 && (
                  <div className="p-4 bg-white/90 backdrop-blur-md rounded-2xl border border-stone-200/80 shadow-soft text-left">
                    <p className="text-xs font-bold text-stone-700 mb-2">Logros especiales</p>
                    <ul className="space-y-2">
                      {seasonalAchievements.map((a) => (
                        <li key={a.id} className="flex items-center gap-3">
                          <span className="text-2xl" aria-hidden="true">{a.emoji}</span>
                          <div>
                            <p className="text-xs font-bold text-stone-800">{a.title}</p>
                            <p className="text-xs text-stone-500">{a.description}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Guide / How MIRATEA Works (A to Z) */}
                <Link
                  href="/ayuda"
                  className="p-4 bg-white/90 backdrop-blur-md rounded-2xl border border-stone-200/80 flex items-center justify-between shadow-soft hover:bg-white hover:border-teal-300 transition-all hover:scale-[1.01] active:scale-98 cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-2xl bg-teal-100/80 text-teal-700 border border-teal-200/60">
                      <HelpCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-stone-700">Cómo funciona MIRATEA</p>
                      <p className="text-xs text-stone-500">Rutinas, objetivos, Sparks ✦ y premios</p>
                    </div>
                  </div>
                  <span className="text-xs text-teal-700 font-semibold">Ver ›</span>
                </Link>

                {/* Feedback / Support Ticket */}
                <button
                  onClick={() => setShowFeedbackModal(true)}
                  className="p-4 bg-white/90 backdrop-blur-md rounded-2xl border border-stone-200/80 flex items-center justify-between shadow-soft hover:bg-white hover:border-rose-300 transition-all hover:scale-[1.01] active:scale-98 cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-2xl bg-rose-100/80 text-rose-700 border border-rose-200/60">
                      <MessageSquare className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-stone-700">Contarnos algo</p>
                      <p className="text-xs text-stone-500">¿Tienes una idea o algo no va bien?</p>
                    </div>
                  </div>
                  <span className="text-xs text-rose-600 font-semibold">Escribir ›</span>
                </button>

                {/* Logout */}
                <button
                  onClick={async () => {
                    if (confirm('¿Quieres cerrar sesión?')) {
                      await signOut();
                      router.replace('/login');
                    }
                  }}
                  className="p-4 bg-rose-500/10 rounded-2xl border border-rose-200/80 flex items-center justify-center gap-2 text-rose-700 text-xs font-bold hover:bg-rose-500/20 transition-all cursor-pointer mt-2"
                >
                  <LogOut className="w-4 h-4 text-rose-600" />
                  Cerrar sesión
                </button>
              </div>
            </motion.div>
          )}

        </AnimatePresence>

      </main>

      {/* Bottom Nav */}
      <nav
        className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-stone-200 px-2 py-1.5 z-30"
        aria-label="Navegación"
      >
        <div className="flex justify-around max-w-md mx-auto">
          {[
            { tab: 'hogar', label: 'Inicio', Icon: Home },
            { tab: 'routines', label: 'Rutinas', Icon: CheckCircle2 },
            { tab: 'goals', label: 'Objetivos', Icon: Compass },
            { tab: 'checkin', label: 'Cómo estoy', Icon: Heart },
            { tab: 'profile', label: 'Ajustes', Icon: Settings },
          ].map(item => {
            const isActive = activeTab === item.tab;
            const IconComponent = item.Icon;
            return (
              <button
                key={item.tab}
                onClick={() => setActiveTab(item.tab as 'hogar' | 'routines' | 'goals' | 'checkin' | 'profile')}
                className={`
                  flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-2xl transition-all cursor-pointer
                  ${isActive
                    ? 'text-bloom-600 bg-bloom-50 font-bold'
                    : 'text-stone-400 hover:text-stone-600'
                  }
                `}
              >
                <IconComponent className={`w-5 h-5 ${isActive ? 'stroke-[2.2]' : 'stroke-[1.6]'}`} aria-hidden="true" />
                <span className="text-[10px] font-medium">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>


      {/* MEMORY & BADGES MODAL */}
      <AnimatePresence>
        {showMemoriesModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowMemoriesModal(false)}
              className="absolute inset-0 bg-stone-900/40 backdrop-blur-sm"
            />

            {/* Modal Card */}
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              transition={{ type: 'spring', duration: 0.5 }}
              className="relative bg-white rounded-3xl p-6 shadow-card border border-stone-100 max-w-md w-full flex flex-col gap-4 max-h-[85dvh] overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <h3 className="font-display text-xl text-stone-800 flex items-center gap-2">
                  <span>📖</span> Libro de recuerdos
                </h3>
                <button
                  onClick={() => setShowMemoriesModal(false)}
                  className="text-stone-400 hover:text-stone-600 text-lg leading-none cursor-pointer"
                >
                  ×
                </button>
              </div>

              {/* Inner Tabs: 'recuerdos' | 'insignias' */}
              <div className="flex flex-col flex-1 overflow-hidden">
                <div className="flex flex-col gap-4 overflow-y-auto pr-1 flex-1">
                  
                  {/* Badges Gallery Section */}
                  <div className="flex flex-col gap-2.5">
                    <h4 className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                      Insignias de Valores ({badges.length})
                    </h4>
                    
                    <div className="flex flex-col gap-2">
                      {badges.map(badge => {
                        const dim = WORLD_THEMES.find(w => w.dimension === badge.dimension_id);
                        const tierColor =
                          badge.badge_tier === 'gold' ? 'bg-yellow-50 border-yellow-200 text-yellow-600' :
                          badge.badge_tier === 'silver' ? 'bg-slate-50 border-slate-200 text-slate-500' :
                          'bg-amber-50 border-amber-200 text-amber-600';
                        return (
                          <div
                            key={badge.id}
                            className={`p-3 rounded-2xl border flex items-center gap-3 shadow-soft ${tierColor}`}
                          >
                            <span className="text-2xl">{dim?.emoji || '🎖️'}</span>
                            <div className="flex-1 text-left">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold capitalize">
                                  {dim?.name.replace('Valle de los ', '').replace('Lago de la ', '').replace('Bosque de la ', '').replace('Montañas del ', '').replace('Reino de la ', '') || 'Insignia'}
                                </span>
                                <span className="text-[9px] uppercase tracking-widest opacity-70">
                                  {badge.badge_tier}
                                </span>
                              </div>
                              {badge.parent_note ? (
                                <p className="text-[11px] text-stone-600 font-medium italic mt-1 font-body leading-relaxed">
                                  &quot;{badge.parent_note}&quot;
                                </p>
                              ) : (
                                <p className="text-[10px] text-stone-400 italic mt-0.5">
                                  Te la ha dado tu familia
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {badges.length === 0 && (
                        <p className="text-stone-400 text-center py-4 text-xs italic">
                          Aún no tienes insignias. Tu familia puede regalarte una cuando quiera reconocer algo bonito que has hecho.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Memories Timeline Section */}
                  <div className="flex flex-col gap-2 mt-4">
                    <h4 className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                      Lo que has vivido
                    </h4>

                    <div className="flex flex-col gap-3 border-l border-stone-150 ml-2 pl-4">
                      {memories.map(mem => (
                        <div key={mem.id} className="relative text-xs">
                          {/* Circle indicator */}
                          <div className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-stone-300 border-2 border-white" />
                          <span className="text-[10px] text-stone-400 leading-none font-body">
                            {new Date(mem.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
                          </span>
                          
                          <div className="font-semibold text-stone-700 mt-0.5">
                            {mem.memory_type === 'routine_constancy_milestone' && `Rutina hecha: ${mem.metadata.routine_title}`}
                            {mem.memory_type === 'difficult_checkin' && `Pasaste un momento difícil`}
                            {mem.memory_type === 'adventure_complete' && `Objetivo conseguido: ${mem.metadata.adventure_title}`}
                            {mem.memory_type === 'parent_badge_award' && (
                              <>
                                <span>Insignia: {mem.metadata.badge_name}</span>
                                {mem.metadata.parent_note && (
                                  <p className="text-stone-500 font-medium italic mt-1 font-body text-[10px] pl-1.5 border-l-2 border-amber-200">
                                    &quot;{mem.metadata.parent_note}&quot;
                                  </p>
                                )}
                              </>
                            )}
                          </div>

                          {mem.memory_type === 'difficult_checkin' && mem.metadata.emotion_word && (
                            <p className="text-stone-400 text-[10px] mt-0.5">
                              Identificaste el sentimiento de &quot;{mem.metadata.emotion_word}&quot;
                            </p>
                          )}
                        </div>
                      ))}

                      {memories.length === 0 && (
                        <p className="text-stone-400 text-left py-4 text-xs italic">
                          Todavía no hay recuerdos. Irán apareciendo cuando hagas rutinas o cuentes cómo estás.
                        </p>
                      )}
                    </div>
                  </div>

                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* REWARDS MODAL */}
      <AnimatePresence>
        {showRewards && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setShowRewards(false);
                setIsRequesting(false);
              }}
              className="absolute inset-0 bg-stone-900/40 backdrop-blur-sm"
            />

            {/* Card */}
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              transition={{ type: 'spring', duration: 0.5 }}
              className="relative bg-white rounded-3xl p-6 shadow-card border border-stone-100 max-w-sm w-full flex flex-col gap-4"
            >
              {isRequesting ? (
                // PROPOSE A REWARD FORM
                <form
                  onSubmit={handleCreateRewardRequest}
                  className="flex flex-col gap-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xl text-stone-800 flex items-center gap-2">
                      <span>☆</span> Pedir Premio
                    </h3>
                    <button
                      type="button"
                      onClick={() => setIsRequesting(false)}
                      className="text-stone-400 hover:text-stone-600 text-lg leading-none cursor-pointer"
                    >
                      ×
                    </button>
                  </div>

                  <p className="text-xs text-stone-500 font-body">
                    Escribe qué te gustaría pedir y elige un dibujo.
                  </p>

                  <div className="flex flex-col gap-3">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider font-body">
                        ¿Qué te gustaría pedir?
                      </span>
                      <input
                        type="text"
                        value={requestTitle}
                        onChange={e => setRequestTitle(e.target.value)}
                        placeholder="Ej: Tarde de cine, Ir a por helado..."
                        maxLength={40}
                        required
                        className="w-full px-4 py-2.5 rounded-2xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-bloom-200 text-sm text-stone-700 bg-stone-50/50"
                      />
                    </label>

                    <div className="flex flex-col gap-1.5 font-body">
                      <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
                        Elige un dibujo
                      </span>
                      <div className="flex gap-2">
                        <span className="w-12 h-12 flex items-center justify-center text-2xl bg-stone-100 border border-stone-200 rounded-2xl">
                          {requestEmoji}
                        </span>
                        <div className="flex-1 flex flex-wrap gap-1 items-center bg-stone-50 p-2 rounded-2xl border border-stone-100 max-h-[80px] overflow-y-auto">
                          {['☆', '✧', '✦', '♡', '☼', '☾', '⚡', '☕', '⚙', '✈', '☘', '⚓', '♫', '✎', '✉'].map(item => (
                            <button
                              key={item}
                              type="button"
                              onClick={() => setRequestEmoji(item)}
                              className={`
                                w-7 h-7 flex items-center justify-center text-sm rounded-lg hover:bg-stone-200 transition-all cursor-pointer
                                ${requestEmoji === item ? 'bg-bloom-100 border border-bloom-300' : ''}
                              `}
                            >
                              {item}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <label className="flex flex-col gap-1.5 font-body">
                      <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider font-body">
                        ¿Cuántas Sparks ✦ crees que vale? (si quieres)
                      </span>
                      <input
                        type="number"
                        value={requestSuggestedCost}
                        onChange={e => setRequestSuggestedCost(e.target.value === '' ? '' : Math.max(0, Number(e.target.value)))}
                        placeholder="Por ejemplo, 20"
                        min={1}
                        className="w-full px-4 py-2.5 rounded-2xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-bloom-200 text-sm text-stone-700 bg-stone-50/50"
                      />
                      <p className="text-[10px] text-stone-400">
                        Al final lo decide tu familia.
                      </p>
                    </label>
                  </div>

                  {requestError && (
                    <p className="text-xs text-red-500 text-center font-body">{requestError}</p>
                  )}

                  <div className="flex gap-2.5 mt-2 font-body">
                    <button
                      type="button"
                      onClick={() => setIsRequesting(false)}
                      className="flex-1 text-xs font-bold py-2.5 rounded-2xl border border-stone-200 text-stone-500 hover:bg-stone-50 transition-colors"
                    >
                      Volver
                    </button>
                    <button
                      type="submit"
                      disabled={requestSubmitting}
                      className="flex-1 text-xs font-bold py-2.5 rounded-2xl bg-bloom-500 hover:bg-bloom-600 text-white transition-colors shadow-soft"
                    >
                      {requestSubmitting ? 'Enviando…' : 'Pedírselo'}
                    </button>
                  </div>
                </form>
              ) : (
                // STANDARD REWARDS CATALOG
                <>
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xl text-stone-800 flex items-center gap-2">
                      <span>🎁</span> Premios
                    </h3>
                    <button
                      onClick={() => setShowRewards(false)}
                      className="text-stone-400 hover:text-stone-600 text-lg leading-none cursor-pointer"
                    >
                      ×
                    </button>
                  </div>

                  <p className="text-xs text-stone-500 font-body">
                    Cambia tus Sparks ✦ por premios que habéis elegido en casa.
                  </p>

                  {toastMessage && (
                    <p role="status" className="text-xs font-body text-amber-900 bg-amber-50 border border-amber-200 rounded-2xl px-3 py-2">
                      {toastMessage}
                    </p>
                  )}

                  <div className="flex flex-col gap-2.5 max-h-[200px] overflow-y-auto pr-1">
                    {rewards.map(reward => {
                      const canAfford = sparkBalance >= reward.cost;
                      const isRedeeming = redeemingId === reward.id;
                      const lastRedeemTime = lastRedemptions[reward.id];
                      const cooldown = getCooldownStatus(reward, lastRedeemTime);
                      const pending = isPending(reward.title);

                      return (
                        <div
                          key={reward.id}
                          className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all duration-200 shadow-sm ${
                            cooldown.isLocked
                              ? 'bg-stone-100/50 border-stone-200/80 grayscale opacity-70'
                              : 'bg-stone-50 border-stone-200'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-2xl">{reward.emoji}</span>
                            <div className="flex flex-col">
                              <span className="text-sm font-semibold text-stone-700">
                                {reward.title}
                              </span>
                              <span className="text-xs font-bold text-amber-600 mt-0.5">
                                {reward.cost} Sparks ✦
                              </span>
                            </div>
                          </div>

                          <button
                            disabled={!canAfford || isRedeeming || cooldown.isLocked || pending}
                            onClick={() => handleRedeem(reward.id, reward.title, reward.cost, reward.emoji)}
                            className={`
                              text-xs font-bold px-3 py-2 rounded-xl transition-all duration-200
                              ${pending
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default'
                                : isRedeeming
                                ? 'bg-stone-200 text-stone-400 cursor-wait'
                                : cooldown.isLocked
                                ? 'bg-stone-100 text-stone-450 border border-stone-200 cursor-not-allowed'
                                : canAfford
                                ? 'bg-amber-500 text-white hover:bg-amber-600 active:scale-[0.96] cursor-pointer shadow-soft'
                                : 'bg-stone-200 text-stone-400 cursor-not-allowed'
                              }
                            `}
                          >
                            {pending
                              ? 'Pedido ✓'
                              : isRedeeming
                              ? 'Pidiendo…'
                              : cooldown.isLocked
                              ? `⌛ ${cooldown.text}`
                              : canAfford
                              ? 'Pedirlo'
                              : 'Todavía no te llega'}
                          </button>
                        </div>
                      );
                    })}

                    {rewards.length === 0 && (
                      <p className="text-stone-400 text-center py-8 text-sm italic font-body">
                        Todavía no hay premios. Pide a tu familia que añada alguno.
                      </p>
                    )}
                  </div>

                  {/* PENDING REQUESTS */}
                  {rewardRequests.length > 0 && (
                    <div className="flex flex-col gap-1.5 mt-2 border-t border-stone-100 pt-3">
                      <h4 className="text-xs font-semibold text-stone-400 uppercase tracking-wider font-body">
                        Lo que has pedido
                      </h4>
                      <div className="flex flex-col gap-1.5 max-h-[100px] overflow-y-auto pr-1">
                        {rewardRequests.map(req => (
                          <div
                            key={req.id}
                            className="flex items-center justify-between p-2.5 bg-amber-50/50 rounded-xl border border-amber-100 text-xs"
                          >
                            <span className="font-semibold text-stone-600 flex items-center gap-2">
                              <span className="text-base">{req.emoji}</span> {req.title}
                            </span>
                            <span className="text-amber-600 font-bold text-[10px] uppercase tracking-wider flex items-center gap-1">
                              ⏳ Esperando a tu familia
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* PROPOSE BUTTON */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsRequesting(true);
                      setRequestTitle('');
                      setRequestEmoji('☆');
                      setRequestError('');
                    }}
                    className="w-full text-xs font-bold py-2.5 rounded-2xl bg-bloom-50 text-bloom-600 border border-bloom-100 hover:bg-bloom-100 transition-colors shadow-soft mt-1.5 flex items-center justify-center gap-1.5 cursor-pointer font-body"
                  >
                    <span>☆</span> Proponer un premio
                  </button>

                  <div className="text-center mt-2 border-t border-stone-100 pt-2">
                    <span className="text-xs text-stone-400 font-body">
                      Tu saldo actual: <strong className="text-amber-500">{sparkBalance} Sparks ✦</strong>
                    </span>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
 
      {/* PROPOSE GOAL MODAL */}
      <GoalProposalModal
        isOpen={isProposingGoal}
        onClose={() => setIsProposingGoal(false)}
        title={goalPropTitle}
        setTitle={setGoalPropTitle}
        why={goalPropWhy}
        setWhy={setGoalPropWhy}
        steps={goalPropSteps}
        setStepValue={setGoalPropStepValue}
        addStep={addGoalPropStep}
        removeStep={removeGoalPropStep}
        setTargetStepCount={setTargetStepCount}
        submitting={goalPropSubmitting}
        error={goalPropError}
        isGeneratingAI={isGeneratingAIDecompose}
        onAIDecompose={handleAIDecomposeInModal}
        onSubmit={handleProposeGoalSubmit}
        onPickTemplate={startFromTemplate}
        sparkLimit={childGoalSparkLimit}
        draftTotalSparks={draftTotalSparks}
        isRevising={isRevisingGoal}
      />

      {/* WORLDS MODAL */}
      <AnimatePresence>
        {showWorldsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowWorldsModal(false)}
              className="absolute inset-0 bg-stone-900/40 backdrop-blur-sm"
            />

            {/* Modal Card */}
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              transition={{ type: 'spring', duration: 0.5 }}
              className="relative bg-white rounded-3xl p-6 shadow-card border border-stone-100 max-w-md w-full flex flex-col gap-4 max-h-[85dvh] overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <h3 className="font-display text-xl text-stone-800 flex items-center gap-2">
                  <span>🗺️</span> Mundos Emocionales
                </h3>
                <button
                  onClick={() => setShowWorldsModal(false)}
                  className="text-stone-400 hover:text-stone-600 text-lg leading-none cursor-pointer"
                >
                  ×
                </button>
              </div>

              <p className="text-xs text-stone-500 font-body">
                Cada mundo crece con lo que haces. ¿Cuál quieres visitar hoy?
              </p>

              <div className="flex flex-col gap-3 overflow-y-auto pr-1">
                {WORLD_THEMES.map(world => {
                  const score = scores[world.dimension] ?? 0;
                  const phase = getWorldPhase(score);
                  const isSelected = selectedWorld.id === world.id;

                  return (
                    <button
                      key={world.id}
                      onClick={() => {
                        setSelectedWorld(world);
                        setShowWorldsModal(false);
                      }}
                      className={`
                        w-full text-left p-4 rounded-3xl border transition-all duration-300 shadow-sm flex items-center justify-between gap-4 cursor-pointer
                        ${isSelected
                          ? 'bg-stone-50 border-stone-300 ring-2 ring-stone-200 scale-[1.01]'
                          : 'bg-white border-stone-150 hover:bg-stone-50/55 hover:scale-[1.005]'
                        }
                      `}
                    >
                      <div className="flex items-center gap-3">
                        <div className="relative w-14 h-14 rounded-2xl overflow-hidden border border-stone-200/50 shadow-inner flex-shrink-0">
                          <div className={`absolute inset-0 bg-gradient-to-b ${world.bgGradient}`} />
                          <div className="absolute inset-0 scale-[0.55] origin-bottom overflow-hidden">
                            <WorldAmbientVisuals worldId={world.id} phase={phase.phase} silentMode={silentMode} />
                          </div>
                          <span className="absolute bottom-0.5 right-0.5 text-xs bg-white/90 rounded-full w-5 h-5 flex items-center justify-center shadow-soft">
                            {world.emoji}
                          </span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-stone-700">{world.name}</span>
                          <span className="text-xs text-stone-400 mt-0.5 max-w-[180px] leading-relaxed">
                            {world.description}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-end flex-shrink-0">
                        <span className="text-[10px] text-stone-400 uppercase tracking-widest leading-none">
                          Estado
                        </span>
                        <span className="text-xs font-semibold text-stone-600 mt-1 flex items-center gap-1">
                          {phase.label} {phase.icon}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <CalmModeModal
        isOpen={showCalmModal}
        onClose={() => setShowCalmModal(false)}
        onComplete={async () => {
          if (!isCooldown) {
            setCurrentCelebration({
              id: Math.random().toString(),
              delta: 1,
              note: 'Por parar y respirar 🌸'
            });
          }
          await submitCheckin(
            { energy_level: 3, valence: 4, emotion_word: 'Tranquilo/a' },
            'free',
            undefined,
            'Respiración guiada en Rincón de Calma 🌸',
            'child'
          );
          if (display) setDialogue(getDialogue('checkin_response'));
          await interact('emotional_checkin', { energy: 3, valence: 4, word: 'Tranquilo/a' });
        }}
        companionName={display?.name}
      />

      {deliveredGift && (
        <SeasonalGiftOverlay
          gift={deliveredGift}
          companionName={display?.name}
          companionStage={display?.stage}
          silentMode={silentMode}
          onEquipSkin={(themeValue) => updateCompanionCustomization({ equipped_color_theme: themeValue })}
          onClose={dismissGift}
        />
      )}

      <CustomizationModal
        isOpen={showCustomization}
        onClose={() => setShowCustomization(false)}
        sparkBalance={sparkBalance}
        onPurchaseSuccess={() => {}} // SparkProvider automatically syncs spark balances in realtime
      />
      {/* COMPANION CHAT MODAL */}
      {display && (
        <CompanionChatModal
          isOpen={showChatModal}
          onClose={(lastReply) => {
            setShowChatModal(false);
            if (lastReply) {
              setDialogue({
                text: lastReply,
                animationCue: 'idle',
                durationMs: 4000
              });
            }
          }}
          display={display}
          childId={profile?.id}
          childName={profile?.display_name || 'amigo'}
          childScores={scores}
          activeGoal={activeGoal}
          activeGoals={activeGoals}
          nextTask={nextTask}
          recentMemories={memories}
          recentCheckins={recentCheckins}
          selectedWorldName={selectedWorld.name}
          activeWorldPhaseLabel={activeWorldPhase.label}
          onInteract={() => interact('free_interaction')}
        />
      )}

      {/* SPARK CELEBRATION OVERLAY */}
      {currentCelebration && (
        <SparkCelebrationOverlay
          delta={currentCelebration.delta}
          note={currentCelebration.note}
          onClose={() => setCurrentCelebration(null)}
        />
      )}

      {/* BADGE CELEBRATION OVERLAY */}
      {currentBadgeCelebration && (
        <BadgeCelebrationOverlay
          dimensionId={currentBadgeCelebration.dimensionId}
          tier={currentBadgeCelebration.tier}
          parentNote={currentBadgeCelebration.parentNote}
          companionName={display?.name}
          onClose={() => setCurrentBadgeCelebration(null)}
        />
      )}

      {/* CHILD FEEDBACK TICKET MODAL */}
      <ChildFeedbackModal
        isOpen={showFeedbackModal}
        onClose={() => setShowFeedbackModal(false)}
        childId={profile?.id}
        childName={profile?.display_name || 'amigo'}
      />

      {/* STORY READER MODAL */}
      <StoryReaderModal
        isOpen={showStoryModal}
        onClose={() => setShowStoryModal(false)}
        story={activeStory}
      />
    </div>
  );
}
