import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";

interface Props {
  date: string | Date;
  className?: string;
}

const MONTHS_BN = [
  "জানুয়ারি",
  "ফেব্রুয়ারি",
  "মার্চ",
  "এপ্রিল",
  "মে",
  "জুন",
  "জুলাই",
  "আগস্ট",
  "সেপ্টেম্বর",
  "অক্টোবর",
  "নভেম্বর",
  "ডিসেম্বর",
];

const MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// 1 হলে "1 day ago", বেশি হলে "2 days ago"
const agoEn = (value: number, unit: string) =>
  `${value} ${unit}${value > 1 ? "s" : ""} ago`;

const getLabel = (date: string | Date, isBn: boolean) => {
  const now = new Date();
  const past = new Date(date);

  const seconds = Math.floor((now.getTime() - past.getTime()) / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  // ৭ দিন বা তার বেশি হলে → তারিখ দেখাও
  if (days >= 7) {
    const day = past.getDate();
    const month = (isBn ? MONTHS_BN : MONTHS_EN)[past.getMonth()];
    const year = past.getFullYear();

    // এই বছরের না হলে সালও দেখাও
    return year === now.getFullYear()
      ? `${day} ${month}`
      : `${day} ${month} ${year}`;
  }

  // ১ দিন থেকে ৬ দিন
  if (days >= 1) {
    return isBn ? `${days} দিন আগে` : agoEn(days, "day");
  }

  // ১ ঘণ্টার বেশি
  if (hours >= 1) {
    return isBn ? `${hours} ঘণ্টা আগে` : agoEn(hours, "hour");
  }

  // ১ মিনিটের বেশি
  if (minutes >= 1) {
    return isBn ? `${minutes} মিনিট আগে` : agoEn(minutes, "minute");
  }

  // এইমাত্র
  return isBn ? "এইমাত্র" : "just now";
};

const TimeAgo = ({ date, className }: Props) => {
  const { i18n } = useTranslation();
  const isBn = i18n.language?.startsWith("bn") ?? false;
  const [label, setLabel] = useState(() => getLabel(date, isBn));

  useEffect(() => {
    setLabel(getLabel(date, isBn));

    // প্রতি ৩০ সেকেন্ডে update
    const interval = setInterval(() => {
      setLabel(getLabel(date, isBn));
    }, 30000);

    return () => clearInterval(interval);
  }, [date, isBn]);

  return (
    <Text
      className={className ?? "text-text-tertiary dark:text-dark-text-tertiary"}
    >
      {label}
    </Text>
  );
};

export default TimeAgo;
