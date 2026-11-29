import React from "react";
import {
  Sparkles,
  MousePointer,
  Keyboard,
  Pin,
  Maximize2,
  Move,
  VolumeX,
  MessageSquareShare,
  EyeOff,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { TipCard } from "./TipCard";
import { CommonLargeCard } from "../../common/index";

const DOCK_TIP_ITEMS = [
  {
    key: "resize",
    icon: <Maximize2 className="w-5 h-5" />,
    titleKey: "dock_btn_resize_title",
    descKey: "dock_btn_resize_desc",
  },
  {
    key: "position",
    icon: <Move className="w-5 h-5" />,
    titleKey: "dock_btn_position_title",
    descKey: "dock_btn_position_desc",
  },
  {
    key: "mute",
    icon: <VolumeX className="w-5 h-5" />,
    titleKey: "dock_btn_mute_title",
    descKey: "dock_btn_mute_desc",
  },
  {
    key: "auto-open",
    icon: <MessageSquareShare className="w-5 h-5" />,
    titleKey: "dock_btn_auto_open_title",
    descKey: "dock_btn_auto_open_desc",
  },
  {
    key: "hide",
    icon: <EyeOff className="w-5 h-5" />,
    titleKey: "dock_btn_hide_title",
    descKey: "dock_btn_hide_desc",
  },
] as const;

export const QuickTipsSection: React.FC = () => {
  const { t } = useTranslation("help");
  return (
    <CommonLargeCard
      icon={<Sparkles className="w-4 h-4 text-primary" />}
      title={t("quick_tips_title")}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <TipCard
          icon={<MousePointer className="w-5 h-5" />}
          title={t("hover_title")}
          description={t("hover_desc")}
        />
        <TipCard
          icon={<Keyboard className="w-5 h-5" />}
          title={t("shortcut_title")}
          badge="Ctrl + Shift + M / ⌘ + Shift + M"
          description={t("shortcut_desc")}
        />
        <TipCard
          icon={<Pin className="w-5 h-5" />}
          title={t("pin_title")}
          badge={t("pin_badge")}
          description={t("pin_desc")}
        />
        {DOCK_TIP_ITEMS.map((item) => (
          <TipCard
            key={item.key}
            icon={item.icon}
            title={t(item.titleKey)}
            badge={t("dock_badge")}
            description={t(item.descKey)}
          />
        ))}
      </div>
    </CommonLargeCard>
  );
};

export default QuickTipsSection;