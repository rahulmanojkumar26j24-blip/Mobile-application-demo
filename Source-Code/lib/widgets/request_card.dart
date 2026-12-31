import 'package:material_ui/material_ui.dart';

import '../models/care_request.dart';
import '../theme/app_theme.dart';

/// Rounded request card with a light border, gentle hover lift,
/// and a thin coloured strip on the left side reflecting request status.
class RequestCard extends StatefulWidget {
  const RequestCard({
    super.key,
    required this.request,
    this.onTap,
    this.actionLabel,
    this.onAction,
  });

  final CareRequest request;
  final VoidCallback? onTap;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  State<RequestCard> createState() => _RequestCardState();
}

class _RequestCardState extends State<RequestCard> {
  bool _hovered = false;

  @override
  Widget build(BuildContext context) {
    final request = widget.request;
    final status = request.status;
    final stripColor = status.stripColor;
    final textTheme = Theme.of(context).textTheme;

    return MouseRegion(
      cursor: widget.onTap != null
          ? SystemMouseCursors.click
          : SystemMouseCursors.basic,
      onEnter: (_) => setState(() => _hovered = true),
      onExit: (_) => setState(() => _hovered = false),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        curve: Curves.easeOutCubic,
        transform: Matrix4.translationValues(0, _hovered ? -2 : 0, 0),
        decoration: BoxDecoration(
          color: AppColors.surface,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(
            color: _hovered
                ? stripColor.withValues(alpha: 0.5)
                : AppColors.border,
          ),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(17),
          child: Material(
            color: Colors.transparent,
            child: InkWell(
              onTap: widget.onTap,
              splashColor: stripColor.withValues(alpha: 0.08),
              highlightColor: AppColors.cream.withValues(alpha: 0.45),
              child: IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Thin coloured status strip on the left side
                    Container(
                      width: 5,
                      color: stripColor,
                    ),
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(16, 15, 16, 15),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                _StatusBadge(status: status),
                                const SizedBox(width: 8),
                                Flexible(
                                  child: Text(
                                    request.category,
                                    overflow: TextOverflow.ellipsis,
                                    style: textTheme.bodySmall?.copyWith(
                                      color: AppColors.mutedText,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            Text(
                              request.title,
                              style: textTheme.titleMedium?.copyWith(
                                color: AppColors.charcoal,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 5),
                            Text(
                              request.summary,
                              style: textTheme.bodyMedium?.copyWith(
                                color: AppColors.mutedText,
                              ),
                            ),
                            const SizedBox(height: 12),
                            Wrap(
                              spacing: 14,
                              runSpacing: 6,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                _MetaChip(
                                  icon: Icons.family_restroom_rounded,
                                  label: request.familyName,
                                ),
                                _MetaChip(
                                  icon: Icons.schedule_rounded,
                                  label: request.schedule,
                                ),
                                _MetaChip(
                                  icon: Icons.place_outlined,
                                  label: request.location,
                                ),
                              ],
                            ),
                            if (widget.actionLabel != null &&
                                widget.onAction != null) ...[
                              const SizedBox(height: 12),
                              Align(
                                alignment: Alignment.centerRight,
                                child: TextButton.icon(
                                  onPressed: widget.onAction,
                                  style: TextButton.styleFrom(
                                    foregroundColor: AppColors.accent,
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 10,
                                      vertical: 6,
                                    ),
                                  ),
                                  icon: const Icon(
                                    Icons.arrow_forward_rounded,
                                    size: 16,
                                  ),
                                  label: Text(widget.actionLabel!),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _StatusBadge extends StatelessWidget {
  const _StatusBadge({required this.status});

  final RequestStatus status;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: status.backgroundColor,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: BoxDecoration(
              color: status.stripColor,
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 6),
          Text(
            status.label,
            style: TextStyle(
              color: status == RequestStatus.pending
                  ? const Color(0xFF8C5A0D)
                  : status == RequestStatus.completed
                      ? const Color(0xFF475059)
                      : status == RequestStatus.cancelled ||
                              status == RequestStatus.reported
                          ? const Color(0xFF8A3E3E)
                          : AppColors.primaryDark,
              fontSize: 12,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

class _MetaChip extends StatelessWidget {
  const _MetaChip({
    required this.icon,
    required this.label,
  });

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 15, color: AppColors.mutedText),
        const SizedBox(width: 5),
        Text(
          label,
          style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: AppColors.mutedText,
                fontWeight: FontWeight.w500,
              ),
        ),
      ],
    );
  }
}
