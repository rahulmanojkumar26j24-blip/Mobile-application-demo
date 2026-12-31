import 'package:material_ui/material_ui.dart';

import '../models/care_request.dart';
import '../theme/app_theme.dart';
import '../widgets/request_card.dart';
import '../widgets/safety_notice.dart';

class DashboardScreen extends StatelessWidget {
  const DashboardScreen({
    super.key,
    required this.requests,
    required this.onViewRequests,
    required this.onOpenSafety,
  });

  final List<CareRequest> requests;
  final VoidCallback onViewRequests;
  final VoidCallback onOpenSafety;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final currentRequests = requests.where((r) => r.status.isCurrent).toList();
    final pendingCount =
        requests.where((r) => r.status == RequestStatus.pending).length;
    final activeCount = requests
        .where((r) =>
            r.status == RequestStatus.accepted ||
            r.status == RequestStatus.active)
        .length;

    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 28),
      children: [
        Text(
          'Welcome back, Maya',
          style: textTheme.headlineMedium,
        ),
        const SizedBox(height: 4),
        Text(
          'A calm space to coordinate trusted everyday help with nearby families.',
          style: textTheme.bodyMedium?.copyWith(color: AppColors.mutedText),
        ),
        const SizedBox(height: 18),
        SafetyNotice(
          compact: true,
          onLearnMore: onOpenSafety,
        ),
        const SizedBox(height: 18),
        _WelcomeHeroCard(
          pendingCount: pendingCount,
          activeCount: activeCount,
          onViewRequests: onViewRequests,
        ),
        const SizedBox(height: 20),
        const _StatusLegendRow(),
        const SizedBox(height: 20),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text('Recent requests', style: textTheme.titleLarge),
            TextButton(
              onPressed: onViewRequests,
              style: TextButton.styleFrom(foregroundColor: AppColors.accent),
              child: const Text('See all'),
            ),
          ],
        ),
        const SizedBox(height: 8),
        for (final request in currentRequests) ...[
          RequestCard(
            request: request,
            onTap: onViewRequests,
            actionLabel: request.status == RequestStatus.pending
                ? 'Review request'
                : 'View details',
            onAction: onViewRequests,
          ),
          const SizedBox(height: 12),
        ],
      ],
    );
  }
}

class _WelcomeHeroCard extends StatelessWidget {
  const _WelcomeHeroCard({
    required this.pendingCount,
    required this.activeCount,
    required this.onViewRequests,
  });

  final int pendingCount;
  final int activeCount;
  final VoidCallback onViewRequests;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppColors.primarySoft,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.primary.withValues(alpha: 0.22)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: AppColors.creamBorder),
                ),
                child: Text(
                  'COMMUNITY BOARD',
                  style: textTheme.labelSmall?.copyWith(
                    color: AppColors.primaryDark,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.6,
                  ),
                ),
              ),
              const Spacer(),
              const Icon(Icons.eco_rounded, color: AppColors.primary, size: 22),
            ],
          ),
          const SizedBox(height: 14),
          Text(
            'Gentle support for busy family days',
            style: textTheme.headlineSmall?.copyWith(color: AppColors.charcoal),
          ),
          const SizedBox(height: 6),
          Text(
            '$pendingCount pending request waiting · $activeCount accepted or active right now.',
            style: textTheme.bodyMedium?.copyWith(color: AppColors.mutedText),
          ),
          const SizedBox(height: 16),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: [
              FilledButton.icon(
                onPressed: onViewRequests,
                style: FilledButton.styleFrom(
                  backgroundColor: AppColors.accent,
                  foregroundColor: Colors.white,
                ),
                icon: const Icon(Icons.arrow_forward_rounded, size: 18),
                label: const Text('Explore requests'),
              ),
              OutlinedButton.icon(
                onPressed: onViewRequests,
                style: OutlinedButton.styleFrom(
                  backgroundColor: AppColors.surface,
                  foregroundColor: AppColors.primaryDark,
                  side: BorderSide(
                    color: AppColors.primary.withValues(alpha: 0.28),
                  ),
                ),
                icon: const Icon(Icons.add_circle_outline_rounded, size: 18),
                label: const Text('New request'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _StatusLegendRow extends StatelessWidget {
  const _StatusLegendRow();

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: const [
        _LegendChip(color: AppColors.statusPending, label: 'Pending'),
        _LegendChip(color: AppColors.statusActive, label: 'Accepted / Active'),
        _LegendChip(color: AppColors.statusCompleted, label: 'Completed'),
        _LegendChip(color: AppColors.statusCancelled, label: 'Cancelled / Reported'),
      ],
    );
  }
}

class _LegendChip extends StatelessWidget {
  const _LegendChip({required this.color, required this.label});

  final Color color;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: AppColors.border),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 8,
            height: 8,
            decoration: BoxDecoration(color: color, shape: BoxShape.circle),
          ),
          const SizedBox(width: 6),
          Text(
            label,
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: AppColors.charcoal,
                  fontWeight: FontWeight.w600,
                ),
          ),
        ],
      ),
    );
  }
}
