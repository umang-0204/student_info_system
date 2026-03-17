const app = angular.module('studentSis', ['ngRoute']);

// --- Routing Configuration ---
app.config(['$routeProvider', function($routeProvider) {
    $routeProvider
        .when('/', {
            templateUrl: 'views/home.html',
            controller: 'HomeController',
            controllerAs: 'homeCtrl'
        })
        .when('/add-student', {
            templateUrl: 'views/add-student.html',
            controller: 'AddStudentController',
            controllerAs: 'addCtrl'
        })
        .when('/students', {
            templateUrl: 'views/students.html',
            controller: 'StudentsController',
            controllerAs: 'stdCtrl'
        })
        .otherwise({
            redirectTo: '/'
        });
}]);

// --- Storage Service ---
app.service('StorageService', function() {
    const STORAGE_KEY = 'studentSis_data';
    
    this.getStudents = function() {
        const data = localStorage.getItem(STORAGE_KEY);
        return data ? JSON.parse(data) : [];
    };
    
    this.saveStudents = function(students) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
    };

    this.addStudent = function(student) {
        const students = this.getStudents();
        student.id = Date.now().toString(); // unique ID
        student.createdAt = new Date().toISOString();
        students.push(student);
        this.saveStudents(students);
    };

    this.updateStudent = function(updatedStudent) {
        const students = this.getStudents();
        const index = students.findIndex(s => s.id === updatedStudent.id);
        if (index !== -1) {
            students[index] = updatedStudent;
            this.saveStudents(students);
        }
    };

    this.deleteStudent = function(id) {
        let students = this.getStudents();
        students = students.filter(s => s.id !== id);
        this.saveStudents(students);
    };
});

// --- Main Controller (Navbar & Utilities) ---
app.controller('MainController', ['$location', '$scope', 'StorageService', function($location, $scope, StorageService) {
    const vm = this;
    
    vm.isActive = function(viewLocation) {
        return viewLocation === $location.path();
    };

    vm.studentCount = function() {
        return StorageService.getStudents().length;
    };

    // Global Toast Notification function
    $scope.showToast = function(message, type = 'success') {
        const toast = document.getElementById('toast');
        const msg = document.getElementById('toast-msg');
        const icon = document.getElementById('toast-icon');

        msg.textContent = message;
        toast.className = `toast ${type}`;
        
        if(type === 'success') {
            icon.className = 'fa-solid fa-circle-check';
        } else {
            icon.className = 'fa-solid fa-circle-exclamation';
        }

        requestAnimationFrame(() => {
            toast.classList.add('show');
        });

        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    };

    // Helper functions for avatars and grades globally available
    $scope.getInitials = function(name) {
        if (!name) return '?';
        const parts = name.split(' ');
        if (parts.length >= 2) {
            return (parts[0][0] + parts[1][0]).toUpperCase();
        }
        return name.substring(0, 2).toUpperCase();
    };

    $scope.getGrade = function(marks) {
        const m = Number(marks);
        if (m >= 95) return 'A+';
        if (m >= 90) return 'A';
        if (m >= 80) return 'B';
        if (m >= 70) return 'C';
        if (m >= 60) return 'D';
        return 'F';
    };

    $scope.getGradeClass = function(grade) {
        if (grade === 'A+') return 'grade-A-plus';
        if (grade === 'A') return 'grade-A';
        if (grade === 'B') return 'grade-B';
        if (grade === 'C') return 'grade-C';
        if (grade === 'D') return 'grade-D';
        return 'grade-F';
    };

    $scope.getProgressColor = function(marks) {
        const m = Number(marks);
        if (m >= 90) return '#10b981'; // success
        if (m >= 70) return '#3b82f6'; // info
        if (m >= 50) return '#f59e0b'; // warning
        return '#ef4444'; // danger
    };
}]);

// --- Home Controller ---
app.controller('HomeController', ['StorageService', function(StorageService) {
    const vm = this;
    
    vm.init = function() {
        vm.students = StorageService.getStudents();
        
        // Calculate Stats
        vm.totalStudents = vm.students.length;
        
        if (vm.totalStudents > 0) {
            const sum = vm.students.reduce((acc, curr) => acc + Number(curr.marks), 0);
            vm.averageMarks = (sum / vm.totalStudents).toFixed(1);
            
            vm.topScore = Math.max(...vm.students.map(s => Number(s.marks)));
        } else {
            vm.averageMarks = 0;
            vm.topScore = 0;
        }

        // Unique courses count
        const courses = new Set(vm.students.map(s => s.course.toLowerCase()));
        vm.totalCourses = courses.size;

        // Recent students (last 4 added)
        vm.recentStudents = [...vm.students]
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .slice(0, 4);
    };

    vm.init();
}]);

// --- Add Student Controller ---
app.controller('AddStudentController', ['$scope', 'StorageService', function($scope, StorageService) {
    const vm = this;
    
    vm.student = {
        name: '',
        course: '',
        marks: '',
        avatarData: null
    };

    $scope.photoSelected = function(element) {
        if (element.files && element.files[0]) {
            const file = element.files[0];
            
            // Validate file type
            if (!file.type.match('image.*')) {
                $scope.showToast('Please select a valid image file (JPG, PNG, WebP).', 'error');
                return;
            }
            
            // Validate file size (e.g., max 2MB)
            if (file.size > 2 * 1024 * 1024) {
                $scope.showToast('Image size should be less than 2MB.', 'error');
                return;
            }

            const reader = new FileReader();
            reader.onload = function(e) {
                // Apply changes to scope since this is outside Angular's lifecycle
                $scope.$apply(function() {
                    vm.student.avatarData = e.target.result;
                });
            };
            reader.readAsDataURL(file);
        }
    };

    vm.addStudent = function() {
        if (vm.addForm.$invalid) {
            $scope.showToast('Please fill all required fields correctly.', 'error');
            return;
        }

        StorageService.addStudent(angular.copy(vm.student));
        $scope.showToast('Student added successfully!', 'success');
        vm.resetForm();
    };

    vm.resetForm = function() {
        vm.student = { name: '', course: '', marks: '' };
        if (vm.addForm) {
            vm.addForm.$setPristine();
            vm.addForm.$setUntouched();
        }
    };
}]);

// --- Students Controller ---
app.controller('StudentsController', ['$scope', 'StorageService', function($scope, StorageService) {
    const vm = this;
    
    vm.students = [];
    vm.searchQuery = '';
    
    // Edit Modal state
    vm.isEditModalOpen = false;
    vm.editStudentData = {};

    vm.loadStudents = function() {
        vm.students = StorageService.getStudents();
    };

    vm.deleteStudent = function(id) {
        if (confirm('Are you sure you want to delete this student?')) {
            StorageService.deleteStudent(id);
            vm.loadStudents();
            $scope.showToast('Student deleted!', 'success');
        }
    };

    vm.openEditModal = function(student) {
        vm.editStudentData = angular.copy(student);
        vm.isEditModalOpen = true;
    };

    vm.closeEditModal = function() {
        vm.isEditModalOpen = false;
        vm.editStudentData = {};
    };

    vm.saveEdit = function() {
        if (vm.editForm.$invalid) {
            $scope.showToast('Please check your inputs.', 'error');
            return;
        }
        StorageService.updateStudent(vm.editStudentData);
        vm.loadStudents();
        vm.closeEditModal();
        $scope.showToast('Student updated successfully!', 'success');
    };

    vm.loadStudents();
}]);
