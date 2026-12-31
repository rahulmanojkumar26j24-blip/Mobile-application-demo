import 'package:material_ui/material_ui.dart';

import '../theme/app_theme.dart';

enum RequestStatus {
  pending,
  accepted,
  active,
  completed,
  cancelled,
  reported,
}

extension RequestStatusStyle on RequestStatus {
  String get label => switch (this) {
        RequestStatus.pending => 'Pending',
        RequestStatus.accepted => 'Accepted',
        RequestStatus.active => 'Active',
        RequestStatus.completed => 'Completed',
        RequestStatus.cancelled => 'Cancelled',
        RequestStatus.reported => 'Reported',
      };

  Color get stripColor => switch (this) {
        RequestStatus.pending => AppColors.statusPending,
        RequestStatus.accepted || RequestStatus.active => AppColors.statusActive,
        RequestStatus.completed => AppColors.statusCompleted,
        RequestStatus.cancelled || RequestStatus.reported => AppColors.statusCancelled,
      };

  Color get backgroundColor => switch (this) {
        RequestStatus.pending => AppColors.statusPendingBg,
        RequestStatus.accepted || RequestStatus.active => AppColors.statusActiveBg,
        RequestStatus.completed => AppColors.statusCompletedBg,
        RequestStatus.cancelled || RequestStatus.reported => AppColors.statusCancelledBg,
      };

  bool get isCurrent =>
      this == RequestStatus.pending ||
      this == RequestStatus.accepted ||
      this == RequestStatus.active;
}

class CareRequest {
  const CareRequest({
    required this.id,
    required this.title,
    required this.familyName,
    required this.category,
    required this.schedule,
    required this.location,
    required this.summary,
    required this.status,
  });

  final String id;
  final String title;
  final String familyName;
  final String category;
  final String schedule;
  final String location;
  final String summary;
  final RequestStatus status;
}

const sampleRequests = <CareRequest>[
  CareRequest(
    id: 'req-1',
    title: 'After-school pickup & homework help',
    familyName: 'Maya & Arun Nair',
    category: 'Childcare',
    schedule: 'Today, 3:30 PM – 6:00 PM',
    location: 'Greenwood Lane',
    summary: 'Looking for a calm, patient helper for two kids (ages 7 and 9) while we wrap up work.',
    status: RequestStatus.pending,
  ),
  CareRequest(
    id: 'req-2',
    title: 'Evening companion for grandmother',
    familyName: 'The Patel Family',
    category: 'Elder Support',
    schedule: 'Active · Tue & Thu, 5:00 PM',
    location: 'Cedar Park',
    summary: 'Light tea prep, reading together, and a gentle walk around the courtyard.',
    status: RequestStatus.active,
  ),
  CareRequest(
    id: 'req-3',
    title: 'Weekend grocery run & meal prep',
    familyName: 'Priya Menon',
    category: 'Home Help',
    schedule: 'Sat, 9:30 AM – 11:30 AM',
    location: 'Maple Street',
    summary: 'Confirmed match with Rohan. Helping pick up fresh produce and pack Sunday lunches.',
    status: RequestStatus.accepted,
  ),
  CareRequest(
    id: 'req-4',
    title: 'Saturday morning garden tidy-up',
    familyName: 'Daniel & Grace Thomas',
    category: 'Errands',
    schedule: 'Completed · Last Saturday',
    location: 'Oakridge',
    summary: 'Cleared fallen leaves, watered porch planters, and sorted recycling bins.',
    status: RequestStatus.completed,
  ),
  CareRequest(
    id: 'req-5',
    title: 'Last-minute dog walk (rainy evening)',
    familyName: 'Neha Kulkarni',
    category: 'Pet Care',
    schedule: 'Cancelled · 2 days ago',
    location: 'Brookside',
    summary: 'Family returned home early and cancelled the walk with advance notice.',
    status: RequestStatus.cancelled,
  ),
  CareRequest(
    id: 'req-6',
    title: 'Unverified late-night tutoring post',
    familyName: 'Community Review',
    category: 'Safety Review',
    schedule: 'Reported · 4 days ago',
    location: 'West End',
    summary: 'Flagged by a member for unclear details. Remember to always verify identity independently.',
    status: RequestStatus.reported,
  ),
];
