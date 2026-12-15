import { Types } from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function objectId(value: unknown) {
  if (typeof value !== 'string' || !Types.ObjectId.isValid(value)) {
    throw httpError(400, 'A valid object ID is required');
  }
  return value;
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!isRecord(input)) throw httpError(400, 'Activity input is required');

  const userId = objectId(input.userId);
  const teamId = objectId(input.teamId);
  if (typeof input.type !== 'string' || input.type.trim().length === 0) {
    throw httpError(400, 'Activity type is required');
  }
  if (typeof input.minutes !== 'number' || !Number.isFinite(input.minutes) || input.minutes <= 0) {
    throw httpError(400, 'Activity minutes must be a positive number');
  }

  const [user, team] = await Promise.all([
    User.findById(userId).select('_id').lean(),
    Team.findById(teamId).select('_id').lean(),
  ]);
  if (!user || !team) throw httpError(404, 'User or team was not found');

  const activity = new Activity({
    user: userId,
    team: teamId,
    type: input.type.trim(),
    minutes: input.minutes,
    points: input.minutes,
    occurredAt: new Date(),
  });
  await activity.save();
  return activity.toObject();
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!isRecord(input)) throw httpError(400, 'Team input is required');
  if (typeof input.name !== 'string' || input.name.trim().length === 0) {
    throw httpError(400, 'Team name is required');
  }
  if (typeof input.mascot !== 'string' || input.mascot.trim().length === 0) {
    throw httpError(400, 'Team mascot is required');
  }

  const membersInput = input.members ?? [];
  if (!Array.isArray(membersInput)) throw httpError(400, 'Team members must be an array');
  const members = membersInput.map(objectId);
  if (members.length > 0) {
    const existingMembers = await User.find({ _id: { $in: members } }).select('_id').lean();
    if (existingMembers.length !== members.length) {
      throw httpError(404, 'One or more team members were not found');
    }
  }

  const team = new Team({
    name: input.name.trim(),
    mascot: input.mascot.trim(),
    members,
  });
  await team.save();
  return team.toObject();
}

export async function getLeaderboard() {
  const [teams, totals] = await Promise.all([
    Team.find().lean(),
    Activity.aggregate<{ _id: Types.ObjectId; totalPoints: number }>([
      { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    ]),
  ]);
  const totalByTeam = new Map(totals.map((total) => [total._id.toString(), total.totalPoints]));

  return teams
    .map((team) => ({
      teamName: team.name,
      totalPoints: totalByTeam.get(team._id.toString()) ?? 0,
    }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

function activityFocus(type: string) {
  switch (type) {
    case 'run':
    case 'walk':
    case 'cycle':
      return 'endurance';
    case 'strength':
      return 'strength';
    case 'mobility':
      return 'mobility';
    default:
      return undefined;
  }
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) throw httpError(404, 'User was not found');

  const recentActivity = await Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean();
  const recentFocus = recentActivity ? activityFocus(recentActivity.type) : undefined;
  const focus = recentFocus ?? user.fitnessGoal;
  const suggestions = await Workout.find({ focus }).lean();
  const reason = recentFocus && recentActivity
    ? `Recent ${recentActivity.type} activity suggests ${focus} workouts.`
    : `Your ${user.fitnessGoal} fitness goal suggests ${focus} workouts.`;

  return suggestions.map((suggestion) => ({ ...suggestion, reason }));
}

export { User };
