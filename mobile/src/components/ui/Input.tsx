import { Eye, EyeOff } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, Text, TextInput, TextInputProps, View } from 'react-native';

import { useAppTheme } from '@/hooks/useAppTheme';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
  isPassword?: boolean;
}

export function Input({
  label,
  error,
  helperText,
  leftIcon,
  rightElement,
  isPassword = false,
  style,
  multiline,
  ...rest
}: InputProps) {
  const { colors } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const [secureVisible, setSecureVisible] = useState(false);

  const borderColor = error
    ? colors.danger
    : focused
      ? colors.primary
      : colors.border;

  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <Text
          style={{
            fontSize: 13,
            fontWeight: '600',
            color: colors.textSecondary,
          }}>
          {label}
        </Text>
      ) : null}

      <View
        style={{
          flexDirection: 'row',
          alignItems: multiline ? 'flex-start' : 'center',
          backgroundColor: colors.card,
          borderWidth: 1.5,
          borderColor,
          borderRadius: 12,
          paddingHorizontal: 14,
          minHeight: multiline ? 88 : 48,
          paddingVertical: multiline ? 10 : 0,
          gap: 10,
        }}>
        {leftIcon ? <View style={{ marginTop: multiline ? 2 : 0 }}>{leftIcon}</View> : null}
        <TextInput
          placeholderTextColor={colors.textMuted}
          secureTextEntry={isPassword && !secureVisible}
          multiline={multiline}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[
            {
              flex: 1,
              fontSize: 15,
              color: colors.text,
              paddingVertical: 10,
            },
            style,
          ]}
          {...rest}
        />
        {isPassword ? (
          <Pressable
            onPress={() => setSecureVisible((v) => !v)}
            accessibilityLabel={secureVisible ? 'Hide password' : 'Show password'}
            hitSlop={8}>
            {secureVisible ? (
              <EyeOff size={18} color={colors.textMuted} />
            ) : (
              <Eye size={18} color={colors.textMuted} />
            )}
          </Pressable>
        ) : (
          rightElement ?? null
        )}
      </View>

      {error ? (
        <Text style={{ fontSize: 12, color: colors.danger, fontWeight: '500' }}>{error}</Text>
      ) : helperText ? (
        <Text style={{ fontSize: 12, color: colors.textMuted }}>{helperText}</Text>
      ) : null}
    </View>
  );
}
