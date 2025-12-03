import { useEffect, useState } from 'react';
import { LivingAppsService, extractRecordId } from '@/services/livingAppsService';
import type { Workouts, WorkoutLogs, Uebungen, Ernaehrung, Koerperdaten, Ziele } from '@/types/app';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { TrendingUp, TrendingDown, Dumbbell, Apple, Target, Activity, PlusCircle, AlertCircle } from 'lucide-react';
import { format, startOfWeek, endOfWeek, subDays, parseISO, isWithinInterval } from 'date-fns';
import { de } from 'date-fns/locale';

// Lookup-Labels für bessere Darstellung
const TRAININGSTYP_LABELS: Record<string, string> = {
  push: 'Push',
  pull: 'Pull',
  beine: 'Beine',
  ganzkoerper: 'Ganzkörper',
  oberkoerper: 'Oberkörper',
  unterkoerper: 'Unterkörper',
  cardio: 'Cardio',
  sonstiges: 'Sonstiges',
};

const STIMMUNG_LABELS: Record<string, string> = {
  schlecht: 'Schlecht',
  okay: 'Okay',
  gut: 'Gut',
  brutal: 'Brutal',
};

// Chart Colors
const CHART_COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82CA9D', '#FFC658', '#FF6B9D'];

export default function Dashboard() {
  // State für alle Daten
  const [workouts, setWorkouts] = useState<Workouts[]>([]);
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLogs[]>([]);
  const [uebungen, setUebungen] = useState<Uebungen[]>([]);
  const [ernaehrung, setErnaehrung] = useState<Ernaehrung[]>([]);
  const [koerperdaten, setKoerperdaten] = useState<Koerperdaten[]>([]);
  const [ziele, setZiele] = useState<Ziele[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Dialog State für neues Workout
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Form State für neues Workout
  const [newWorkout, setNewWorkout] = useState({
    datum: format(new Date(), 'yyyy-MM-dd'),
    typ: 'push' as const,
    dauer_minuten: 60,
    stimmung: 'gut' as const,
    rest_day: false,
  });

  // Daten laden
  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [
        workoutsData,
        workoutLogsData,
        uebungenData,
        ernaehrungData,
        koerperdatenData,
        zieleData,
      ] = await Promise.all([
        LivingAppsService.getWorkouts(),
        LivingAppsService.getWorkoutLogs(),
        LivingAppsService.getUebungen(),
        LivingAppsService.getErnaehrung(),
        LivingAppsService.getKoerperdaten(),
        LivingAppsService.getZiele(),
      ]);

      setWorkouts(workoutsData);
      setWorkoutLogs(workoutLogsData);
      setUebungen(uebungenData);
      setErnaehrung(ernaehrungData);
      setKoerperdaten(koerperdatenData);
      setZiele(zieleData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Laden der Daten');
    } finally {
      setLoading(false);
    }
  };

  // Neues Workout speichern
  const handleSaveWorkout = async () => {
    try {
      setIsSaving(true);
      await LivingAppsService.createWorkout(newWorkout);
      setSaveSuccess(true);

      // Daten neu laden
      await loadAllData();

      // Dialog nach 1 Sekunde schließen
      setTimeout(() => {
        setIsDialogOpen(false);
        setSaveSuccess(false);
        // Form zurücksetzen
        setNewWorkout({
          datum: format(new Date(), 'yyyy-MM-dd'),
          typ: 'push',
          dauer_minuten: 60,
          stimmung: 'gut',
          rest_day: false,
        });
      }, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Speichern');
    } finally {
      setIsSaving(false);
    }
  };

  // === BERECHNUNGEN FÜR KPIs ===

  // Aktuelle Woche
  const now = new Date();
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(now, { weekStartsOn: 1 });

  // Workouts diese Woche (ohne Ruhetage)
  const workoutsThisWeek = workouts.filter((w) => {
    if (w.fields.rest_day) return false;
    if (!w.fields.datum) return false;
    try {
      const workoutDate = parseISO(w.fields.datum);
      return isWithinInterval(workoutDate, { start: weekStart, end: weekEnd });
    } catch {
      return false;
    }
  });

  const workoutsCountThisWeek = workoutsThisWeek.length;

  // Durchschnittliche Trainingsdauer diese Woche
  const avgDurationThisWeek =
    workoutsThisWeek.length > 0
      ? Math.round(
          workoutsThisWeek.reduce((sum, w) => sum + (w.fields.dauer_minuten || 0), 0) /
            workoutsThisWeek.length
        )
      : 0;

  // Ernährung heute
  const today = format(now, 'yyyy-MM-dd');
  const ernaehrungToday = ernaehrung.filter((e) => e.fields.datum === today);

  const kalorienToday = ernaehrungToday.reduce((sum, e) => sum + (e.fields.kalorien || 0), 0);
  const proteinToday = ernaehrungToday.reduce((sum, e) => sum + (e.fields.protein || 0), 0);

  // Aktives Ziel
  const activeGoal = ziele.find((z) => z.fields.status === 'aktiv');
  const goalKalorien = activeGoal?.fields.taeglich_kalorien || 2500;
  const goalProtein = activeGoal?.fields.taeglich_protein || 150;
  const goalTrainingstage = activeGoal?.fields.trainingstage_pro_woche || 4;

  // Kalorienfortschritt
  const kalorienProgress = Math.round((kalorienToday / goalKalorien) * 100);
  const proteinProgress = Math.round((proteinToday / goalProtein) * 100);
  const trainingsProgress = Math.round((workoutsCountThisWeek / goalTrainingstage) * 100);

  // Aktuelles Gewicht
  const sortedKoerperdaten = [...koerperdaten].sort((a, b) => {
    if (!a.fields.datum || !b.fields.datum) return 0;
    return new Date(b.fields.datum).getTime() - new Date(a.fields.datum).getTime();
  });
  const currentWeight = sortedKoerperdaten[0]?.fields.gewicht_kg || null;
  const previousWeight = sortedKoerperdaten[1]?.fields.gewicht_kg || null;
  const weightChange =
    currentWeight && previousWeight ? currentWeight - previousWeight : null;

  // === CHART DATEN ===

  // Gewichtsverlauf (letzte 30 Tage)
  const last30Days = subDays(now, 30);
  const weightData = koerperdaten
    .filter((k) => {
      if (!k.fields.datum) return false;
      try {
        const date = parseISO(k.fields.datum);
        return date >= last30Days;
      } catch {
        return false;
      }
    })
    .sort((a, b) => {
      if (!a.fields.datum || !b.fields.datum) return 0;
      return new Date(a.fields.datum).getTime() - new Date(b.fields.datum).getTime();
    })
    .map((k) => ({
      datum: k.fields.datum ? format(parseISO(k.fields.datum), 'dd.MM', { locale: de }) : '',
      gewicht: k.fields.gewicht_kg || 0,
    }));

  // Kalorien letzte 7 Tage
  const last7Days = subDays(now, 7);
  const kalorienByDay: Record<string, number> = {};

  ernaehrung.forEach((e) => {
    if (!e.fields.datum) return;
    try {
      const date = parseISO(e.fields.datum);
      if (date >= last7Days) {
        const dayKey = format(date, 'yyyy-MM-dd');
        kalorienByDay[dayKey] = (kalorienByDay[dayKey] || 0) + (e.fields.kalorien || 0);
      }
    } catch {
      // Ignoriere ungültige Daten
    }
  });

  const kalorienChartData = Object.entries(kalorienByDay)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([datum, kalorien]) => ({
      datum: format(parseISO(datum), 'dd.MM', { locale: de }),
      kalorien,
      ziel: goalKalorien,
    }));

  // Trainingsverteilung nach Typ
  const trainingsTypCount: Record<string, number> = {};
  workouts.forEach((w) => {
    if (w.fields.rest_day) return;
    const typ = w.fields.typ || 'sonstiges';
    trainingsTypCount[typ] = (trainingsTypCount[typ] || 0) + 1;
  });

  const trainingsTypData = Object.entries(trainingsTypCount).map(([typ, count]) => ({
    name: TRAININGSTYP_LABELS[typ] || typ,
    value: count,
  }));

  // Top 5 Übungen (nach Anzahl Logs)
  const uebungLogCount: Record<string, { count: number; name: string }> = {};

  workoutLogs.forEach((log) => {
    const uebungId = extractRecordId(log.fields.uebung);
    if (!uebungId) return;

    if (!uebungLogCount[uebungId]) {
      const uebung = uebungen.find((u) => u.record_id === uebungId);
      uebungLogCount[uebungId] = {
        count: 0,
        name: uebung?.fields.name || 'Unbekannt',
      };
    }
    uebungLogCount[uebungId].count++;
  });

  const topUebungen = Object.entries(uebungLogCount)
    .sort(([, a], [, b]) => b.count - a.count)
    .slice(0, 5)
    .map(([, data]) => data);

  // Letzte 5 Workouts für Aktivitätsfeed
  const recentWorkouts = [...workouts]
    .sort((a, b) => {
      if (!a.fields.datum || !b.fields.datum) return 0;
      return new Date(b.fields.datum).getTime() - new Date(a.fields.datum).getTime();
    })
    .slice(0, 5);

  // === RENDER ===

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Activity className="h-12 w-12 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Lade Dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background p-8">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button onClick={loadAllData} className="mt-4">
          Erneut versuchen
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Fitness & Ernährungs-Tracker</h1>
              <p className="text-muted-foreground mt-1">
                {format(now, 'EEEE, d. MMMM yyyy', { locale: de })}
              </p>
            </div>
            <Button onClick={() => setIsDialogOpen(true)} size="lg" className="gap-2">
              <PlusCircle className="h-5 w-5" />
              Neues Workout
            </Button>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 space-y-8">
        {/* KPI Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {/* Workouts diese Woche */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Workouts diese Woche</CardTitle>
              <Dumbbell className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{workoutsCountThisWeek}</div>
              <div className="flex items-center gap-2 mt-2">
                <div className="flex-1 bg-secondary rounded-full h-2">
                  <div
                    className="bg-primary h-2 rounded-full transition-all"
                    style={{ width: `${Math.min(trainingsProgress, 100)}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {goalTrainingstage} Ziel
                </p>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                {trainingsProgress >= 100 ? '🎉 Wochenziel erreicht!' : `${trainingsProgress}% des Wochenziels`}
              </p>
            </CardContent>
          </Card>

          {/* Ø Trainingsdauer */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Ø Trainingsdauer</CardTitle>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{avgDurationThisWeek} Min</div>
              <p className="text-xs text-muted-foreground mt-2">
                Diese Woche
              </p>
            </CardContent>
          </Card>

          {/* Kalorien heute */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Kalorien heute</CardTitle>
              <Apple className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{kalorienToday}</div>
              <div className="flex items-center gap-2 mt-2">
                <div className="flex-1 bg-secondary rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${
                      kalorienProgress > 110 ? 'bg-red-500' : 'bg-primary'
                    }`}
                    style={{ width: `${Math.min(kalorienProgress, 100)}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {goalKalorien} Ziel
                </p>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Protein: {proteinToday}g / {goalProtein}g ({proteinProgress}%)
              </p>
            </CardContent>
          </Card>

          {/* Aktuelles Gewicht */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Aktuelles Gewicht</CardTitle>
              <Target className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {currentWeight ? `${currentWeight} kg` : 'Keine Daten'}
              </div>
              {weightChange !== null && (
                <div className="flex items-center gap-1 mt-2">
                  {weightChange > 0 ? (
                    <TrendingUp className="h-4 w-4 text-red-500" />
                  ) : weightChange < 0 ? (
                    <TrendingDown className="h-4 w-4 text-green-500" />
                  ) : null}
                  <p className={`text-xs ${weightChange > 0 ? 'text-red-500' : weightChange < 0 ? 'text-green-500' : 'text-muted-foreground'}`}>
                    {weightChange > 0 ? '+' : ''}{weightChange?.toFixed(1)} kg zur letzten Messung
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Charts Row 1 */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Gewichtsverlauf */}
          <Card>
            <CardHeader>
              <CardTitle>Gewichtsverlauf (30 Tage)</CardTitle>
              <CardDescription>Entwicklung deines Körpergewichts</CardDescription>
            </CardHeader>
            <CardContent>
              {weightData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={weightData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="datum" />
                    <YAxis domain={['auto', 'auto']} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="gewicht"
                      stroke="#0088FE"
                      strokeWidth={2}
                      dot={{ r: 4 }}
                      name="Gewicht (kg)"
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                  <div className="text-center">
                    <Target className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>Keine Körperdaten vorhanden</p>
                    <p className="text-xs mt-1">Erfasse dein erstes Gewicht, um den Verlauf zu sehen</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Kalorien letzte 7 Tage */}
          <Card>
            <CardHeader>
              <CardTitle>Kalorienaufnahme (7 Tage)</CardTitle>
              <CardDescription>Tägliche Kalorien vs. Ziel</CardDescription>
            </CardHeader>
            <CardContent>
              {kalorienChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={kalorienChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="datum" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="kalorien" fill="#00C49F" name="Kalorien" />
                    <Line
                      type="monotone"
                      dataKey="ziel"
                      stroke="#FF8042"
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      name="Ziel"
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                  <div className="text-center">
                    <Apple className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>Keine Ernährungsdaten vorhanden</p>
                    <p className="text-xs mt-1">Erfasse deine erste Mahlzeit</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Charts Row 2 */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Trainingstypen Verteilung */}
          <Card>
            <CardHeader>
              <CardTitle>Trainingsverteilung</CardTitle>
              <CardDescription>Verteilung nach Trainingstyp</CardDescription>
            </CardHeader>
            <CardContent>
              {trainingsTypData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={trainingsTypData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                      outerRadius={100}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {trainingsTypData.map((_entry, index) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                  <div className="text-center">
                    <Dumbbell className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>Keine Workouts vorhanden</p>
                    <p className="text-xs mt-1">Starte dein erstes Training</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Top Übungen */}
          <Card>
            <CardHeader>
              <CardTitle>Top 5 Übungen</CardTitle>
              <CardDescription>Deine meistgenutzten Übungen</CardDescription>
            </CardHeader>
            <CardContent>
              {topUebungen.length > 0 ? (
                <div className="space-y-4">
                  {topUebungen.map((uebung, index) => (
                    <div key={index} className="flex items-center gap-4">
                      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary">
                        {index + 1}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium">{uebung.name}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="flex-1 bg-secondary rounded-full h-2">
                            <div
                              className="bg-primary h-2 rounded-full"
                              style={{
                                width: `${(uebung.count / topUebungen[0].count) * 100}%`,
                              }}
                            />
                          </div>
                          <p className="text-xs text-muted-foreground w-12 text-right">
                            {uebung.count}x
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                  <div className="text-center">
                    <Activity className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>Keine Workout-Logs vorhanden</p>
                    <p className="text-xs mt-1">Logge deine ersten Übungen</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle>Letzte Workouts</CardTitle>
            <CardDescription>Deine neuesten Trainingseinheiten</CardDescription>
          </CardHeader>
          <CardContent>
            {recentWorkouts.length > 0 ? (
              <div className="space-y-3">
                {recentWorkouts.map((workout) => (
                  <div
                    key={workout.record_id}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex-shrink-0">
                        {workout.fields.rest_day ? (
                          <Badge variant="secondary">Ruhetag</Badge>
                        ) : (
                          <Badge>{TRAININGSTYP_LABELS[workout.fields.typ || 'sonstiges']}</Badge>
                        )}
                      </div>
                      <div>
                        <p className="font-medium">
                          {workout.fields.datum
                            ? format(parseISO(workout.fields.datum), 'EEEE, d. MMMM', {
                                locale: de,
                              })
                            : 'Kein Datum'}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {workout.fields.rest_day
                            ? 'Regeneration'
                            : `${workout.fields.dauer_minuten || 0} Minuten`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {workout.fields.stimmung && (
                        <Badge variant="outline">
                          {STIMMUNG_LABELS[workout.fields.stimmung]}
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Dumbbell className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>Noch keine Workouts vorhanden</p>
                <p className="text-xs mt-1">Klicke auf "Neues Workout" um zu starten</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Active Goal Card */}
        {activeGoal && (
          <Card>
            <CardHeader>
              <CardTitle>Aktives Ziel</CardTitle>
              <CardDescription>Dein aktuelles Trainingsziel</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-4">
                <div className="p-4 border rounded-lg">
                  <p className="text-sm font-medium text-muted-foreground">Tägliche Kalorien</p>
                  <p className="text-2xl font-bold mt-1">{activeGoal.fields.taeglich_kalorien || 0}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm font-medium text-muted-foreground">Tägliches Protein</p>
                  <p className="text-2xl font-bold mt-1">{activeGoal.fields.taeglich_protein || 0}g</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm font-medium text-muted-foreground">Trainingstage/Woche</p>
                  <p className="text-2xl font-bold mt-1">{activeGoal.fields.trainingstage_pro_woche || 0}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm font-medium text-muted-foreground">Schlafziel</p>
                  <p className="text-2xl font-bold mt-1">{activeGoal.fields.schlaf_ziel_stunden || 0}h</p>
                </div>
              </div>
              {activeGoal.fields.notizen && (
                <div className="mt-4 p-4 bg-muted rounded-lg">
                  <p className="text-sm font-medium mb-1">Notizen:</p>
                  <p className="text-sm text-muted-foreground">{activeGoal.fields.notizen}</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Dialog für neues Workout */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Neues Workout erfassen</DialogTitle>
            <DialogDescription>
              Logge dein Training und verfolge deinen Fortschritt
            </DialogDescription>
          </DialogHeader>

          {saveSuccess ? (
            <div className="py-8 text-center">
              <div className="mx-auto w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mb-4">
                <svg
                  className="w-8 h-8 text-green-600"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path d="M5 13l4 4L19 7"></path>
                </svg>
              </div>
              <p className="font-semibold text-lg">Workout gespeichert!</p>
            </div>
          ) : (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="datum">Datum</Label>
                <Input
                  id="datum"
                  type="date"
                  value={newWorkout.datum}
                  onChange={(e) => setNewWorkout({ ...newWorkout, datum: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="typ">Trainingstyp</Label>
                <Select
                  value={newWorkout.typ}
                  onValueChange={(value: any) => setNewWorkout({ ...newWorkout, typ: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(TRAININGSTYP_LABELS).map(([key, label]) => (
                      <SelectItem key={key} value={key}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="dauer">Dauer (Minuten)</Label>
                <Input
                  id="dauer"
                  type="number"
                  min="0"
                  value={newWorkout.dauer_minuten}
                  onChange={(e) =>
                    setNewWorkout({ ...newWorkout, dauer_minuten: parseInt(e.target.value) || 0 })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="stimmung">Stimmung</Label>
                <Select
                  value={newWorkout.stimmung}
                  onValueChange={(value: any) => setNewWorkout({ ...newWorkout, stimmung: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(STIMMUNG_LABELS).map(([key, label]) => (
                      <SelectItem key={key} value={key}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="rest_day"
                  checked={newWorkout.rest_day}
                  onCheckedChange={(checked) =>
                    setNewWorkout({ ...newWorkout, rest_day: checked === true })
                  }
                />
                <Label htmlFor="rest_day" className="cursor-pointer">
                  Ruhetag
                </Label>
              </div>
            </div>
          )}

          {!saveSuccess && (
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                Abbrechen
              </Button>
              <Button onClick={handleSaveWorkout} disabled={isSaving}>
                {isSaving ? 'Speichere...' : 'Workout speichern'}
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
