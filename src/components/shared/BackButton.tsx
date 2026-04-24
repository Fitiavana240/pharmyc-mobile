import { TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigationHistory } from '../../context/NavigationHistoryContext';
import { COLORS } from '../../constants/colors';

export const BackButton = () => {
  const { goBack } = useNavigationHistory();
  return (
    <TouchableOpacity onPress={goBack} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
      <Ionicons name="arrow-back" size={24} color={COLORS.secondary} />
    </TouchableOpacity>
  );
};