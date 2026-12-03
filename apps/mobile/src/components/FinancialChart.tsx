import React, { useState } from "react";
import { View } from "react-native";
import Svg, {
  Path,
  Line,
  Text as SText,
  Circle,
  Defs,
  LinearGradient,
  Stop,
} from "react-native-svg";
import { series } from "@doomfarm/domain/finance";
import type { Workspace } from "@doomfarm/domain/types";

export function Chart({ data, n = 6 }: { data: Workspace; n?: number }) {
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const w = Math.max(250, Math.floor(measuredWidth || 320));
  const h = 185;
  const leftPad = 46;
  const rightPad = 14;
  const topY = 20;
  const baseY = 152;
  const plotW = Math.max(120, w - leftPad - rightPad);

  const vals = series(data, n);
  const max = Math.max(
    4000,
    Math.ceil(
      Math.max(...vals.map((v) => Math.max(v.income, v.expense)), 1) / 4000,
    ) * 4000,
  );
  const x = (i: number) =>
    leftPad + (n > 1 ? (i * plotW) / (n - 1) : plotW / 2);
  const y = (v: number) => baseY - ((baseY - topY) * v) / max;

  function curve(key: "income" | "expense") {
    let p = "M" + x(0) + " " + y(vals[0][key]);
    for (let i = 1; i < n; i++) {
      const mid = (x(i - 1) + x(i)) / 2;
      p +=
        " C" +
        mid +
        " " +
        y(vals[i - 1][key]) +
        " " +
        mid +
        " " +
        y(vals[i][key]) +
        " " +
        x(i) +
        " " +
        y(vals[i][key]);
    }
    return p;
  }

  return (
    <View
      style={{ width: "100%", overflow: "hidden" }}
      onLayout={(e) => setMeasuredWidth(e.nativeEvent.layout.width)}
    >
      <Svg
        accessibilityLabel="Income and expense trends"
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
      >
        <Defs>
          <LinearGradient id="income" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#a4ba81" stopOpacity=".4" />
            <Stop offset="1" stopColor="#d5dfca" stopOpacity=".06" />
          </LinearGradient>
        </Defs>
        {[0, 1, 2, 3, 4].map((i) => (
          <React.Fragment key={i}>
            <Line
              x1={leftPad - 4}
              x2={w - rightPad + 4}
              y1={y((max * i) / 4)}
              y2={y((max * i) / 4)}
              stroke="#e2e7de"
              strokeDasharray="4 5"
            />
            <SText
              x="2"
              y={y((max * i) / 4) + 4}
              fontSize="10.5"
              fill="#728071"
            >
              {i ? "₹" + (max * i) / 4000 + "k" : "₹0"}
            </SText>
          </React.Fragment>
        ))}
        <Path
          d={`${curve("income")} L${x(n - 1)} ${baseY} L${x(0)} ${baseY}Z`}
          fill="url(#income)"
        />
        {(["income", "expense"] as const).map((k, idx) => (
          <React.Fragment key={k}>
            <Path
              d={curve(k)}
              fill="none"
              stroke={idx ? "#ca8d2c" : "#337d58"}
              strokeWidth="2.8"
            />
            {vals.map((v, i) => (
              <Circle
                key={i}
                cx={x(i)}
                cy={y(v[k])}
                r="3.3"
                fill="white"
                stroke={idx ? "#ca8d2c" : "#337d58"}
                strokeWidth="2"
              />
            ))}
          </React.Fragment>
        ))}
        {vals.map((v, i) => (
          <SText
            key={i}
            x={x(i)}
            y="175"
            fontSize="10.5"
            textAnchor="middle"
            fill="#697569"
          >
            {v.label}
          </SText>
        ))}
      </Svg>
    </View>
  );
}
