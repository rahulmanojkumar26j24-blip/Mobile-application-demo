import 'package:material_ui/material_ui.dart';

import '../theme/app_theme.dart';
import '../widgets/safety_notice.dart';

class GuideScreen extends StatelessWidget {
  const GuideScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 28),
      children: [
        Text('Family safety guide', style: textTheme.headlineMedium),
        const SizedBox(height: 4),
        Text(
          'Warm community connections start with thoughtful, independent checks.',
          style: textTheme.bodyMedium?.copyWith(color: AppColors.mutedText),
        ),
        const SizedBox(height: 18),
        const SafetyNotice(),
        const SizedBox(height: 18),
        const _SafetyTipCard(
          icon: Icons.badge_outlined,
          title: 'Joining does not equal a background check',
          body:
              'Every member creates a profile, but LeafCare does not perform formal criminal, identity, or reference background checks automatically.',
        ),
        const SizedBox(height: 12),
        const _SafetyTipCard(
          icon: Icons.groups_outlined,
          title: 'Meet first in a public, comfortable space',
          body:
              'Arrange a short daytime video call or coffee chat before inviting someone to assist at home.',
        ),
        const SizedBox(height: 12),
        const _SafetyTipCard(
          icon: Icons.call_outlined,
          title: 'Ask for and confirm personal references',
          body:
              'Speak directly with families or neighbors who have worked with the helper before.',
        ),
        const SizedBox(height: 12),
        const _SafetyTipCard(
          icon: Icons.flag_outlined,
          title: 'Report anything that feels off',
          body:
              'Flagged posts are marked with a muted red strip so neighbors can stay informed and careful.',
        ),
      ],
    );
  }
}

class _SafetyTipCard extends StatefulWidget {
  const _SafetyTipCard({
    required this.icon,
    required this.title,
    required this.body,
  });

  final IconData icon;
  final String title;
  final String body;

  @override
  State<_SafetyTipCard> createState() => _SafetyTipCardState();
}

class _SafetyTipCardState extends State<_SafetyTipCard> {
  bool _hovered = false;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return MouseRegion(
      onEnter: (_) => setState(() => _hovered = true),
      onExit: (_) => setState(() => _hovered = false),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        curve: Curves.easeOutCubic,
        transform: Matrix4.translationValues(0, _hovered ? -2 : 0, 0),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: AppColors.surface,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(
            color: _hovered
                ? AppColors.primary.withValues(alpha: 0.4)
                : AppColors.border,
          ),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                color: AppColors.primarySoft,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(widget.icon, color: AppColors.primaryDark, size: 20),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(widget.title, style: textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(
                    widget.body,
                    style: textTheme.bodyMedium?.copyWith(
                      color: AppColors.mutedText,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
