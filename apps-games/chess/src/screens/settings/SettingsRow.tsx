import { Icon, type IconName } from "../../components/icons";

/** One tappable line of the Settings list: icon, title, one-line summary and a chevron. */
export function SettingsRow({
  id,
  icon,
  title,
  summary,
  onOpen,
}: {
  readonly id: string;
  readonly icon: IconName;
  readonly title: string;
  readonly summary: string;
  readonly onOpen: () => void;
}) {
  return (
    <button type="button" class="ch-settings-row" data-settings-row={id} onClick={onOpen}>
      <span class="ch-settings-row-icon">
        <Icon name={icon} size={22} />
      </span>
      <span class="ch-settings-row-text">
        <span class="ch-settings-row-title">{title}</span>
        <span class="ch-settings-row-summary">{summary}</span>
      </span>
      <span class="ch-settings-row-chevron">
        <Icon name="chevron" size={20} />
      </span>
    </button>
  );
}
