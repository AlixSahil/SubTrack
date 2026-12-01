import React from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop, Path } from 'react-native-svg';

interface SubTrackLogoProps {
  size?: number;
}

export function SubTrackLogo({ size = 44 }: SubTrackLogoProps) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <Defs>
          <LinearGradient id="subtrackGrad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#4F46E5" />
            <Stop offset="1" stopColor="#3B82F6" />
          </LinearGradient>
        </Defs>
        <Rect width="48" height="48" rx="14" fill="url(#subtrackGrad)" />
        <Path
          d="M15 19.5C15 17.567 16.567 16 18.5 16H29.5C31.433 16 33 17.567 33 19.5V21.5H15V19.5Z"
          fill="rgba(255,255,255,0.9)"
        />
        <Path
          d="M15 24H33V29.5C33 31.433 31.433 33 29.5 33H18.5C16.567 33 15 31.433 15 29.5V24ZM25.5 27.5C24.6716 27.5 24 28.1716 24 29C24 29.8284 24.6716 30.5 25.5 30.5H29C29.8284 30.5 30.5 29.8284 30.5 29C30.5 28.1716 29.8284 27.5 29 27.5H25.5Z"
          fill="#FFFFFF"
        />
      </Svg>
    </View>
  );
}
