import { Icon, type IconName } from "../Icon";
import styles from "./TabBar.module.css";

export type TabBarItem<Value extends string> = { value: Value; label: string; icon: IconName };

/**
 * The views of a panel, one equal column each with an icon over its name, meant to sit at the bottom within reach
 * of the thumb. The chosen one is marked by color and a rule above it.
 */
export function TabBar<Value extends string>({ label, items, value, onChange }: {
  label: string;
  items: TabBarItem<Value>[];
  value: Value;
  onChange: (value: Value) => void;
}) {
  return (
    <div className={styles.bar} role="group" aria-label={label}>
      {items.map(item => (
        <button key={item.value} type="button" className={styles.tab} aria-pressed={item.value === value}
          onClick={() => onChange(item.value)}>
          <Icon name={item.icon} />
          {item.label}
        </button>
      ))}
    </div>
  );
}
